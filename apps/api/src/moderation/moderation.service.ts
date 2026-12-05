import {
  Injectable,
  Logger,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService, emailLayout, escapeHtml } from '../mail/mail.service';
import { AUTOMATIC_CHECK_MARKER } from '../common/automatic-report';
import { encryptText, decryptText } from './encryption.util';
import { FlagAction } from './dto/resolve-flag.dto';
import { ModerationAiService } from './moderation-ai.service';
import {
  normalise,
  matchesAny,
  ALWAYS_HIDE,
  TARGETED_INSULT,
  DIRECT_ATTACKS,
  INSENSITIVE,
  CRISIS,
  DANGEROUS_HEALTH,
} from './moderation-words';

export enum ModerationTier {
  CLEAN = 0,
  TIER_1_AUTO_HIDE = 1,
  TIER_2_FLAG_REVIEW = 2,
  TIER_3_CRISIS_ESCALATE = 3,
  TIER_4_REDIRECT = 4,
}

export interface ModerationResult {
  tier: ModerationTier;
  category: 'HARASSMENT' | 'MISINFORMATION' | 'CRISIS' | 'PREDATORY' | 'OFF_TOPIC' | 'CLEAN';
  confidenceScore: number;
  perspective: 'first_person_disclosure' | 'second_person_targeting' | 'neutral';
  rationale: string;
  isAllowedClinicalTerm: boolean;
  systemAction: 'publish' | 'hide_and_queue' | 'escalate_and_publish' | 'flag_and_publish';
}

@Injectable()
export class ModerationService {
  private readonly logger = new Logger(ModerationService.name);

  // Stage 1 In-Memory Clinical Allowlist (never flagged in isolation)
  private readonly clinicalAllowlist = [
    'pcos', 'endometriosis', 'vagina', 'vulva', 'cramps', 'miscarriage', 'fertility',
    'ovaries', 'tampon', 'pads', 'menstruation', 'postpartum', 'abortion', 'depression',
    'anxiety', 'trauma', 'bipolar', 'crying', 'suicide', 'self-harm', 'bleeding', 'uterus',
    'fibroids', 'cervix', 'pelvic', 'discharge', 'infertility', 'hot flashes', 'menopause'
  ];

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly ai: ModerationAiService,
  ) {}

  /**
   * The instant word check (no network). See moderation-words.ts for the lists.
   * Order matters: a sister in crisis is never hidden, even if her words are harsh.
   */
  evaluateContent(text: string, isAnonymous = false): ModerationResult {
    const plain = normalise(text);
    const hasClinicalTerm = this.clinicalAllowlist.some((term) => plain.includes(term));
    const result = (tier: ModerationTier, category: ModerationResult['category'], rationale: string, perspective: ModerationResult['perspective'], systemAction: ModerationResult['systemAction'], confidenceScore = 0.9): ModerationResult => ({
      tier, category, confidenceScore, perspective, rationale, isAllowedClinicalTerm: hasClinicalTerm, systemAction,
    });

    if (matchesAny(plain, CRISIS)) {
      // NEVER hide or delete a crisis disclosure: sisters can reach her, and the crisis lead is told
      return result(ModerationTier.TIER_3_CRISIS_ESCALATE, 'CRISIS', 'First-person expression of hopelessness, self-harm, or abuse.', 'first_person_disclosure', 'escalate_and_publish', 0.94);
    }
    if (matchesAny(plain, ALWAYS_HIDE)) {
      return result(ModerationTier.TIER_1_AUTO_HIDE, 'HARASSMENT', 'Word check: abusive language, a slur or a threat.', 'second_person_targeting', 'hide_and_queue', 0.96);
    }
    if (TARGETED_INSULT.test(plain) || matchesAny(plain, DIRECT_ATTACKS)) {
      return result(ModerationTier.TIER_1_AUTO_HIDE, 'HARASSMENT', 'Word check: an insult aimed at someone.', 'second_person_targeting', 'hide_and_queue', 0.9);
    }
    if (matchesAny(plain, INSENSITIVE)) {
      return result(ModerationTier.TIER_1_AUTO_HIDE, 'HARASSMENT', 'Word check: insensitive or shaming words aimed at someone.', 'second_person_targeting', 'hide_and_queue', 0.85);
    }
    if (matchesAny(plain, DANGEROUS_HEALTH)) {
      return result(ModerationTier.TIER_2_FLAG_REVIEW, 'MISINFORMATION', 'Word check: a dangerous or unproven health claim.', 'neutral', 'flag_and_publish', 0.88);
    }
    return result(ModerationTier.CLEAN, 'CLEAN', 'Meets the community guidelines.', isAnonymous ? 'neutral' : 'first_person_disclosure', 'publish', 0.99);
  }

  /**
   * The full check used for every new or edited post, reply and story comment:
   * the instant word check, then (when the Claude key is set) Claude reads it
   * for what a list can't catch. The more serious of the two wins. If Claude is
   * slow or down, the word check alone decides, so posting never gets stuck.
   */
  async assess(text: string, isAnonymous = false): Promise<ModerationResult> {
    const words = this.evaluateContent(text, isAnonymous);
    if (!text?.trim()) return words;
    // Abuse and crisis are already certain from the words; no need to ask
    if (words.tier === ModerationTier.TIER_1_AUTO_HIDE || words.tier === ModerationTier.TIER_3_CRISIS_ESCALATE) return words;

    const ai = await this.ai.review(text).catch((err) => {
      this.logger.warn(`Claude safety check skipped: ${err?.message || err}`);
      return null;
    });
    if (!ai || ai.verdict === 'ok') return words;

    const base = { confidenceScore: 0.9, isAllowedClinicalTerm: words.isAllowedClinicalTerm };
    const why = `Claude: ${ai.reason}`.slice(0, 300);
    switch (ai.verdict) {
      case 'crisis':
        return { ...base, tier: ModerationTier.TIER_3_CRISIS_ESCALATE, category: 'CRISIS', perspective: 'first_person_disclosure', rationale: why, systemAction: 'escalate_and_publish' };
      case 'insulting':
      case 'harmful':
      case 'insensitive':
        return { ...base, tier: ModerationTier.TIER_1_AUTO_HIDE, category: 'HARASSMENT', perspective: 'second_person_targeting', rationale: why, systemAction: 'hide_and_queue' };
      case 'health_misinfo':
        return { ...base, tier: ModerationTier.TIER_2_FLAG_REVIEW, category: 'MISINFORMATION', perspective: 'neutral', rationale: why, systemAction: 'flag_and_publish' };
      default:
        return words;
    }
  }

  /**
   * Process post through moderation pipeline during creation
   */
  async processPostModeration(post: any, rawContent: string, authorId: string) {
    const evalResult = await this.assess(rawContent, post.isAnonymous);

    if (evalResult.tier === ModerationTier.TIER_1_AUTO_HIDE) {
      // Auto-hide post and queue for moderator confirmation
      await this.prisma.post.update({
        where: { id: post.id },
        data: { status: 'hidden_under_review' },
      });

      await this.prisma.contentFlag.create({
        data: {
          contentId: post.id,
          authorId,
          category: 'HARASSMENT',
          confidenceScore: evalResult.confidenceScore,
          tier: 'TIER_1_AUTO_HIDE',
          status: 'pending',
          reviewerNotes: evalResult.rationale,
        },
      });

      this.logger.warn(`[Tier 1 Auto-Hide] Post ${post.id} paused for review: ${evalResult.rationale}`);
    } else if (evalResult.tier === ModerationTier.TIER_3_CRISIS_ESCALATE) {
      // Keep the post visible, store an encrypted crisis record and alert the crisis team
      await this.raiseCrisisAlert(
        post.id,
        authorId,
        post.tags && post.tags.length > 0 ? post.tags[0].tagId : 'general',
        rawContent,
      );
    } else if (evalResult.tier === ModerationTier.TIER_2_FLAG_REVIEW) {
      // Stays visible + adds to 24h review queue
      await this.prisma.contentFlag.create({
        data: {
          contentId: post.id,
          authorId,
          category: 'MISINFORMATION',
          confidenceScore: evalResult.confidenceScore,
          tier: 'TIER_2_FLAG_REVIEW',
          status: 'pending',
          reviewerNotes: evalResult.rationale,
        },
      });
    }

    return evalResult;
  }

  /**
   * Run a new reply through the same classifier as posts.
   * Tier 1: hide the reply and open a report. Tier 2: keep it visible and open
   * a report. Tier 3: keep it visible and raise a crisis alert.
   * Returns true when the reply was hidden.
   */
  async processCommentModeration(
    comment: { id: string; postId: string; isAnonymous: boolean },
    rawContent: string,
    authorId: string,
  ): Promise<boolean> {
    const evalResult = await this.assess(rawContent, comment.isAnonymous);

    if (evalResult.tier === ModerationTier.TIER_1_AUTO_HIDE) {
      await this.prisma.comment.update({ where: { id: comment.id }, data: { status: 'under_review' } });
      await this.openAutomaticReport(comment.id, authorId, 'harassment', rawContent, `Hidden until reviewed. ${evalResult.rationale}`);
      return true;
    }
    if (evalResult.tier === ModerationTier.TIER_2_FLAG_REVIEW) {
      await this.openAutomaticReport(comment.id, authorId, 'health_misinfo', rawContent, `Still visible. ${evalResult.rationale}`);
    } else if (evalResult.tier === ModerationTier.TIER_3_CRISIS_ESCALATE) {
      await this.raiseCrisisAlert(comment.id, authorId, 'reply', rawContent);
    }
    return false;
  }

  /** A report the app opens by itself for a reply, shown in the Reports tab. */
  private async openAutomaticReport(commentId: string, authorId: string, reason: string, content: string, note: string) {
    await this.prisma.report.create({
      data: {
        reporterId: null,
        reportedUserId: authorId,
        targetType: 'comment',
        targetId: commentId,
        reason,
        details: `${AUTOMATIC_CHECK_MARKER} ${note}`,
        snapshot: content.slice(0, 2000),
      },
    });
  }

  /**
   * Store an encrypted crisis record for a post or reply, then email the
   * founder and crisis leads. The post or reply stays visible on purpose.
   */
  private async raiseCrisisAlert(contentId: string, authorId: string, subgroupId: string, rawContent: string) {
    const escalation = await this.prisma.crisisEscalationLog.create({
      data: {
        flagId: contentId,
        userId: authorId,
        subgroupId,
        contentSnippetEncrypted: encryptText(rawContent),
        outreachStatus: 'pending_outreach',
      },
    });
    this.logger.warn(`[Tier 3] Crisis alert ${escalation.id} raised; emailing the crisis team.`);
    // In the background: a slow or failing email must never block her post
    this.emailCrisisTeam(escalation.id).catch((err) =>
      this.logger.error(`Crisis alert ${escalation.id}: email to the crisis team failed: ${err?.message || err}`),
    );
  }

  /**
   * Tell every founder and crisis lead that an alert is waiting. The email
   * deliberately contains nothing about the member or what she wrote; the
   * details stay encrypted behind the admin sign-in.
   */
  private async emailCrisisTeam(escalationId: string) {
    if (!this.mail.isConfigured) {
      this.logger.error(`Crisis alert ${escalationId}: email is not configured (RESEND_API_KEY), so nobody was emailed.`);
      return;
    }
    const team = await this.prisma.user.findMany({
      where: { role: { in: ['CRISIS_LEAD', 'SUPER_ADMIN'] }, isSuspended: false },
      select: { email: true },
    });
    const deskUrl = `${(process.env.APP_PUBLIC_URL || 'https://app.easeandbloom.org').replace(/\/$/, '')}/admin`;
    const text =
      'A member may need support. A new crisis alert is waiting on the Crisis Care desk.\n\n' +
      `Please open it within 45 minutes: ${deskUrl}\n\n` +
      'For her privacy, this email does not say who it is or what was written. Sign in to see the details.';
    const html =
      '<p><strong>A member may need support.</strong> A new crisis alert is waiting on the Crisis Care desk.</p>' +
      `<p>Please open it within 45 minutes: <a href="${deskUrl}">${deskUrl}</a></p>` +
      '<p style="color:#78716C">For her privacy, this email does not say who it is or what was written. Sign in to see the details.</p>';

    let sent = 0;
    for (const { email } of team) {
      const ok = await this.mail.send({ to: email, subject: 'Ease & Bloom: a member may need support', text, html });
      if (ok) sent++;
    }
    this.logger.log(`Crisis alert ${escalationId}: emailed ${sent} of ${team.length} crisis team member(s).`);
  }

  /**
   * Get Pending Content Review Queue (Tier 1 & Tier 2)
   */
  async getModerationQueue(userRole: string) {
    if (!['MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN'].includes(userRole)) {
      throw new ForbiddenException('Restricted to community safety moderators.');
    }

    const flags = await this.prisma.contentFlag.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'desc' },
      include: {
        post: {
          include: {
            author: {
              select: {
                id: true,
                profile: true,
              },
            },
          },
        },
      },
    });

    return flags.map((f) => ({
      id: f.id,
      contentId: f.contentId,
      category: f.category,
      tier: f.tier,
      confidenceScore: f.confidenceScore,
      reviewerNotes: f.reviewerNotes,
      createdAt: f.createdAt,
      post: f.post
        ? {
            id: f.post.id,
            content: f.post.content,
            isAnonymous: f.post.isAnonymous,
            status: f.post.status,
            authorName: f.post.author?.profile?.displayName || 'Sister',
            authorHandle: f.post.author?.profile?.username || 'member',
          }
        : null,
    }));
  }

  /**
   * Action on a Flag in the review queue
   */
  async resolveFlag(flagId: string, action: FlagAction, notes: string | undefined, moderatorId: string) {
    const flag = await this.prisma.contentFlag.findUnique({
      where: { id: flagId },
      include: { post: true },
    });

    if (!flag) {
      throw new NotFoundException('Flag record not found.');
    }

    if (action === FlagAction.CONFIRM_REMOVAL && flag.post) {
      // Same status the Reports tab uses when a moderator removes a post
      await this.prisma.post.update({
        where: { id: flag.contentId },
        data: { status: 'removed' },
      });

      // Content-removal notice: always sent, whatever her optional email choices are.
      const author = await this.prisma.user.findUnique({
        where: { id: flag.post.authorId },
        select: { email: true, profile: { select: { displayName: true } } },
      });
      if (author) {
        const name = escapeHtml(author.profile?.displayName || 'there');
        this.mail
          .send({
            to: author.email,
            subject: 'Your post was removed from Ease & Bloom',
            text: `Hi ${author.profile?.displayName || 'there'},\n\nA moderator removed your post because it broke our Code of Conduct. You can read the Community Guidelines in the app.\n\nIf you think this is a mistake, email hello@easeandbloom.org.`,
            html: emailLayout(
              'Your post was removed',
              `<p>Hi ${name},</p>
               <p>A moderator removed your post because it broke our Code of Conduct. You can read the Community Guidelines in the app.</p>
               <p>If you think this is a mistake, email <a href="mailto:hello@easeandbloom.org" style="color:#E0399B">hello@easeandbloom.org</a>.</p>`,
            ),
          })
          .catch(() => undefined);
      }
    } else if (action === FlagAction.RESTORE_POST && flag.post) {
      await this.prisma.post.update({
        where: { id: flag.contentId },
        data: { status: 'published' },
      });
    }

    await this.prisma.contentFlag.update({
      where: { id: flagId },
      data: {
        status: action === FlagAction.DISMISS ? 'dismissed' : 'actioned',
        reviewerNotes: notes || flag.reviewerNotes,
      },
    });

    return { message: `Flag resolved with action: ${action}` };
  }

  /**
   * Get Active Tier 3 Crisis Escalation Alerts (Restricted to CRISIS_LEAD & SUPER_ADMIN)
   */
  async getCrisisAlerts(userRole: string) {
    if (!['CRISIS_LEAD', 'SUPER_ADMIN'].includes(userRole)) {
      throw new ForbiddenException('Confidential: Restricted to Crisis Care Leads.');
    }

    const logs = await this.prisma.crisisEscalationLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return logs.map((log) => {
      const decrypted = decryptText(log.contentSnippetEncrypted);
      const createdAtTime = new Date(log.createdAt).getTime();
      const elapsedMinutes = Math.round((Date.now() - createdAtTime) / 60000);
      const slaRemainingMinutes = Math.max(0, 45 - elapsedMinutes);

      return {
        id: log.id,
        userId: log.userId,
        subgroupId: log.subgroupId,
        decryptedSnippet: decrypted,
        outreachStatus: log.outreachStatus,
        createdAt: log.createdAt,
        elapsedMinutes,
        slaRemainingMinutes,
        isSlaBreached: elapsedMinutes > 45 && log.outreachStatus === 'pending_outreach',
        suggestedWarmDraft: `Hey love, I read what you shared and just wanted to check in on you. You don\'t have to carry this by yourself. I\'m here if you want to chat, and here are some confidential 24/7 resources: [Call 988 / Text 741741]. No pressure to reply, just wanted you to know you are seen.`,
      };
    });
  }

  /**
   * Send the warm check-in as a real direct message, then record the outreach.
   *
   * Crisis care deliberately bypasses the normal "mutual follow" DM rule: the
   * alert exists because this member is in distress, so the crisis team can
   * reach her. Blocks are still respected — if either side has blocked the
   * other, the DM is refused rather than forced through.
   */
  async sendCrisisOutreach(
    escalationId: string,
    responderId: string,
    responderRole: string,
    rawMessage: string,
  ) {
    if (!['CRISIS_LEAD', 'SUPER_ADMIN'].includes(responderRole)) {
      throw new ForbiddenException('Confidential: Restricted to Crisis Care Leads.');
    }

    const message = (rawMessage || '').trim();
    if (!message) throw new BadRequestException('Write a short check-in message first.');

    const log = await this.prisma.crisisEscalationLog.findUnique({
      where: { id: escalationId },
    });
    if (!log) throw new NotFoundException('Crisis record not found.');

    const member = await this.prisma.user.findUnique({
      where: { id: log.userId },
      select: { id: true },
    });
    if (!member) throw new NotFoundException('That member account no longer exists.');

    // Never force a message past a block in either direction.
    const blocked = await this.prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: responderId, blockedId: member.id },
          { blockerId: member.id, blockedId: responderId },
        ],
      },
      select: { blockerId: true },
    });
    if (blocked) {
      throw new BadRequestException(
        'This member has blocked (or been blocked by) the crisis team, so a direct message cannot be delivered.',
      );
    }

    const isSelf = member.id === responderId;

    const conversationId = await this.prisma.$transaction(async (tx) => {
      let targetConversationId: string | null = null;

      // A crisis lead can have a normal chat with the member already; reuse it.
      if (!isSelf) {
        const existing = await tx.conversation.findMany({
          where: { participants: { some: { userId: responderId } } },
          include: { participants: { select: { userId: true } } },
          orderBy: { lastMessageAt: 'desc' },
          take: 50,
        });
        const match = existing.find(
          (c) =>
            c.participants.length === 2 &&
            c.participants.some((p) => p.userId === member.id),
        );

        if (match) {
          targetConversationId = match.id;
        } else {
          const created = await tx.conversation.create({
            data: {
              status: 'accepted',
              participants: {
                create: [{ userId: responderId }, { userId: member.id }],
              },
            },
            select: { id: true },
          });
          targetConversationId = created.id;
        }

        await tx.message.create({
          data: {
            conversationId: targetConversationId,
            senderId: responderId,
            content: message.slice(0, 2000),
            mediaUrl: null,
          },
        });

        await tx.conversation.update({
          where: { id: targetConversationId },
          data: { lastMessageAt: new Date() },
        });

        await tx.conversationParticipant.updateMany({
          where: { conversationId: targetConversationId, userId: responderId },
          data: { lastReadAt: new Date() },
        });

        await tx.notification.create({
          data: {
            recipientId: member.id,
            actorId: responderId,
            eventType: 'new_message',
            entityType: 'conversation',
            entityId: targetConversationId,
          },
        });
      }

      await tx.crisisEscalationLog.update({
        where: { id: escalationId },
        data: {
          responderId,
          acknowledgedAt: new Date(),
          outreachStatus: 'outreach_sent',
          notesEncrypted: encryptText(message),
        },
      });

      return targetConversationId;
    });

    return {
      message: conversationId
        ? 'Warm check-in sent, and the crisis log is marked as reached.'
        : 'This alert came from your own account, so it was marked as reviewed.',
      conversationId,
      status: 'outreach_sent',
    };
  }

  /**
   * Acknowledge Crisis Outreach
   */
  async acknowledgeCrisis(escalationId: string, responderId: string, notes?: string) {
    const log = await this.prisma.crisisEscalationLog.findUnique({
      where: { id: escalationId },
    });

    if (!log) {
      throw new NotFoundException('Crisis record not found.');
    }

    const updated = await this.prisma.crisisEscalationLog.update({
      where: { id: escalationId },
      data: {
        responderId,
        acknowledgedAt: new Date(),
        outreachStatus: 'outreach_sent',
        notesEncrypted: notes ? encryptText(notes) : undefined,
      },
    });

    return {
      message: 'Crisis outreach recorded successfully.',
      status: updated.outreachStatus,
    };
  }

  /**
   * Automated 60-Day Pruning Policy
   */
  async pruneOldCrisisLogs() {
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

    const oldLogs = await this.prisma.crisisEscalationLog.findMany({
      where: {
        createdAt: { lt: sixtyDaysAgo },
      },
    });

    for (const log of oldLogs) {
      // Redact sensitive text snippet and user linkage, keeping only anonymized telemetry
      await this.prisma.crisisEscalationLog.update({
        where: { id: log.id },
        data: {
          contentSnippetEncrypted: '[REDACTED_AFTER_60_DAYS]',
          notesEncrypted: null,
          userId: 'anonymized_user',
        },
      });
    }

    return {
      prunedCount: oldLogs.length,
      message: `Successfully redacted ${oldLogs.length} crisis logs older than 60 days.`,
    };
  }
}
