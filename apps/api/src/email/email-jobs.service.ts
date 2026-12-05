import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { EmailSenderService } from './email-sender.service';

/** Notifications that count as gentle community activity (never DMs). */
const SOCIAL_EVENTS = [
  'like_received',
  'reply_received',
  'note_verified',
  'mention',
  'follow_received',
  'follow_request',
  'follow_accepted',
  'connect_request',
  'connect_accepted',
];

/**
 * Activity emails are batched: one gentle note every few hours, never one per
 * like. The digest check rides along on the same timer.
 */
const TICK_EVERY = 2 * 60 * 60 * 1000;
/** Give the app time to show a notification before it is emailed. */
const ACTIVITY_MIN_AGE = 30 * 60 * 1000;
/** Anything older than this is no longer news. */
const ACTIVITY_MAX_AGE = 24 * 60 * 60 * 1000;
const DIGEST_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
/** Lagos is UTC+1 all year (no daylight saving), so a fixed offset is exact. */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

interface DigestCandidate {
  id: string;
  content: string;
  authorId: string;
  communityId: string | null;
  authorName: string;
}

/**
 * Sends the two optional emails:
 *  - community activity, batched into one gentle note (never one email per like)
 *  - a weekly digest, claimed once per week so a restart can't send it twice
 *
 * Account and safety email is not handled here: it is always sent.
 */
@Injectable()
export class EmailJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailJobsService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly sender: EmailSenderService,
  ) {}

  onModuleInit() {
    if (process.env.EMAIL_SCHEDULER === 'off') return;
    setTimeout(() => void this.tick(), 45_000);
    this.timer = setInterval(() => void this.tick(), TICK_EVERY);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.sendCommunityActivityEmails();
      await this.sendWeeklyDigests();
    } catch (err) {
      this.logger.warn(`Email jobs failed: ${(err as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  private async markEmailed(ids: string[], at: Date) {
    if (!ids.length) return;
    await this.prisma.notification.updateMany({
      where: { id: { in: ids } },
      data: { emailedAt: at },
    });
  }

  private async sendCommunityActivityEmails() {
    const now = new Date();
    const rows = await this.prisma.notification.findMany({
      where: {
        emailedAt: null,
        isRead: false,
        eventType: { in: SOCIAL_EVENTS },
        createdAt: {
          gte: new Date(now.getTime() - ACTIVITY_MAX_AGE),
          lte: new Date(now.getTime() - ACTIVITY_MIN_AGE),
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 2000,
      select: { id: true, recipientId: true, actorId: true, eventType: true },
    });
    if (!rows.length) return;

    // Without an email provider nothing can be sent; mark them so we don't scan
    // the same rows every run.
    if (!this.mail.isConfigured) {
      await this.markEmailed(rows.map((row) => row.id), now);
      return;
    }

    const byRecipient = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = byRecipient.get(row.recipientId) || [];
      list.push(row);
      byRecipient.set(row.recipientId, list);
    }

    const recipients = await this.prisma.user.findMany({
      where: { id: { in: [...byRecipient.keys()] } },
      select: {
        id: true,
        email: true,
        isSuspended: true,
        emailCommunityActivity: true,
        profile: { select: { displayName: true, quietHoursStart: true, quietHoursEnd: true } },
      },
    });

    const actorIds = [
      ...new Set(rows.map((row) => row.actorId).filter((id): id is string => Boolean(id))),
    ];
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, profile: { select: { displayName: true } } },
        })
      : [];
    const actorNames = new Map(actors.map((actor) => [actor.id, actor.profile?.displayName || 'A sister']));

    for (const recipient of recipients) {
      const own = byRecipient.get(recipient.id) || [];
      const ids = own.map((row) => row.id);

      // She switched this off (or is suspended): these rows will never be emailed.
      if (recipient.isSuspended || !recipient.emailCommunityActivity) {
        await this.markEmailed(ids, now);
        continue;
      }

      // Quiet hours: leave them queued for the morning.
      if (this.inQuietHours(now, recipient.profile?.quietHoursStart, recipient.profile?.quietHoursEnd)) {
        continue;
      }

      const items = own.map((row) => ({
        eventType: row.eventType,
        actorName: row.actorId ? actorNames.get(row.actorId) || 'A sister' : 'A sister',
      }));

      try {
        const sent = await this.sender.sendCommunityActivity(recipient, items);
        if (sent) await this.markEmailed(ids, now);
      } catch (err) {
        this.logger.warn(
          `Community activity email failed for ${recipient.id}: ${(err as Error).message}`,
        );
      }
    }
  }

  private async sendWeeklyDigests() {
    const now = new Date();
    const key = this.weeklyDigestKey(now);
    if (!key) return;

    // Claim this week first, so a restart or a second server can't send it twice.
    const alreadySent = await this.prisma.emailJobRun.findUnique({ where: { key } });
    if (alreadySent) return;
    const claimed = await this.prisma.emailJobRun
      .create({ data: { key } })
      .then(() => true)
      .catch(() => false);
    if (!claimed) return;

    if (!this.mail.isConfigured) {
      this.logger.warn('Weekly digest skipped: RESEND_API_KEY is not set.');
      return;
    }

    const candidates = await this.digestCandidates(now);
    if (!candidates.length) return;

    // Blocks, mutes and hidden communities are per member, so each digest gets
    // its own visible top three rather than a community-wide list.
    const { hiddenUsers, hiddenCommunities } = await this.visibilityByMember();

    const members = await this.prisma.user.findMany({
      where: { emailWeeklyDigest: true, isSuspended: false },
      select: { id: true, email: true, profile: { select: { displayName: true } } },
    });

    for (let i = 0; i < members.length; i += 10) {
      await Promise.all(
        members.slice(i, i + 10).map(async (member) => {
          const posts = candidates
            .filter((post) => !hiddenUsers.get(member.id)?.has(post.authorId))
            .filter(
              (post) =>
                !post.communityId || !hiddenCommunities.get(member.id)?.has(post.communityId),
            )
            .slice(0, 3)
            .map((post) => ({
              id: post.id,
              content: post.content,
              authorName: post.authorName,
            }));

          if (!posts.length) return;

          try {
            await this.sender.sendWeeklyDigest(member, posts);
          } catch (err) {
            this.logger.warn(
              `Weekly digest email failed for ${member.id}: ${(err as Error).message}`,
            );
          }
        }),
      );
    }

    this.logger.log(`Weekly digest ${key} sent to ${members.length} member(s).`);
  }

  /** Monday 09:00 Lagos, as a key that is the same for the whole week. */
  private weeklyDigestKey(now: Date): string | null {
    const lagos = new Date(now.getTime() + LAGOS_OFFSET_MS);
    const daysSinceMonday = (lagos.getUTCDay() + 6) % 7;
    const mondayMs = Date.UTC(
      lagos.getUTCFullYear(),
      lagos.getUTCMonth(),
      lagos.getUTCDate() - daysSinceMonday,
    );
    const dueMs = mondayMs + 9 * 60 * 60 * 1000;
    if (lagos.getTime() < dueMs) return null;
    return `weekly-digest:${new Date(mondayMs).toISOString().slice(0, 10)}`;
  }

  private async digestCandidates(now: Date): Promise<DigestCandidate[]> {
    const posts = await this.prisma.post.findMany({
      where: {
        status: 'published',
        // Sensitive posts stay blurred in the app; never put their words in an inbox.
        contentWarning: null,
        createdAt: { gte: new Date(now.getTime() - DIGEST_WINDOW_MS) },
        OR: [{ communityId: null }, { community: { keepPostsInside: false } }],
      },
      orderBy: [{ likesCount: 'desc' }, { commentsCount: 'desc' }, { createdAt: 'desc' }],
      // Enough candidates to still have three after per-member hiding.
      take: 40,
      select: {
        id: true,
        content: true,
        isAnonymous: true,
        authorId: true,
        communityId: true,
        author: { select: { profile: { select: { displayName: true } } } },
      },
    });

    return posts.map((post) => ({
      id: post.id,
      content: this.snippet(post.content),
      authorId: post.authorId,
      communityId: post.communityId,
      authorName: post.isAnonymous
        ? 'Anonymous sister'
        : post.author.profile?.displayName || 'A sister',
    }));
  }

  /** Everyone each member has hidden: blocks (both ways), mutes, and hidden communities. */
  private async visibilityByMember() {
    const [blocks, mutes, hides] = await Promise.all([
      this.prisma.block.findMany({ select: { blockerId: true, blockedId: true } }),
      this.prisma.mute.findMany({ select: { muterId: true, mutedId: true } }),
      this.prisma.communityHide.findMany({ select: { userId: true, communityId: true } }),
    ]);

    const add = (map: Map<string, Set<string>>, key: string, value: string) => {
      const set = map.get(key) || new Set<string>();
      set.add(value);
      map.set(key, set);
    };

    const hiddenUsers = new Map<string, Set<string>>();
    for (const block of blocks) {
      // A block hides each sister from the other.
      add(hiddenUsers, block.blockerId, block.blockedId);
      add(hiddenUsers, block.blockedId, block.blockerId);
    }
    for (const mute of mutes) add(hiddenUsers, mute.muterId, mute.mutedId);

    const hiddenCommunities = new Map<string, Set<string>>();
    for (const hide of hides) add(hiddenCommunities, hide.userId, hide.communityId);

    return { hiddenUsers, hiddenCommunities };
  }

  private snippet(value: string) {
    const clean = value.replace(/\s+/g, ' ').trim();
    return clean.length > 160 ? `${clean.slice(0, 157)}…` : clean;
  }

  /** Her quiet hours (default 22:00 -> 08:00), read in Lagos time. */
  private inQuietHours(now: Date, start?: string | null, end?: string | null) {
    const startHour = parseInt((start || '22:00').split(':')[0], 10);
    const endHour = parseInt((end || '08:00').split(':')[0], 10);
    if (Number.isNaN(startHour) || Number.isNaN(endHour)) return false;

    const lagos = new Date(now.getTime() + LAGOS_OFFSET_MS);
    const hour = lagos.getUTCHours();
    if (startHour <= endHour) return hour >= startHour && hour < endHour;
    return hour >= startHour || hour < endHour;
  }
}
