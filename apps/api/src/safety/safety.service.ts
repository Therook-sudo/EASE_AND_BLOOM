import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimiter } from '../auth/rate-limiter';
import { LinkSafetyService, isProtectedDomain, registrableDomain } from './link-safety.service';
import { CreateReportDto } from './dto/safety.dto';
import { AUTOMATIC_CHECK_MARKER } from '../common/automatic-report';
import { MailService, emailLayout, escapeHtml } from '../mail/mail.service';

const MODERATOR_ROLES = ['MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN'];
/** This many different members reporting a post or reply hides it until a moderator looks */
const AUTO_HIDE_AFTER = 3;

/** Blocking, muting and reporting. */
@Injectable()
export class SafetyService {
  private readonly reportsByUser = new RateLimiter(20, 60 * 60 * 1000);

  constructor(
    private readonly prisma: PrismaService,
    private readonly links: LinkSafetyService,
    private readonly mail: MailService,
  ) {}

  // ---------- Blocks and mutes ----------

  /** Everyone whose posts she shouldn't see: people she blocked, people who blocked her, and people she muted. */
  async hiddenUserIds(viewerId?: string | null): Promise<string[]> {
    if (!viewerId) return [];
    const [blocks, mutes] = await Promise.all([
      this.prisma.block.findMany({
        where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
        select: { blockerId: true, blockedId: true },
      }),
      this.prisma.mute.findMany({ where: { muterId: viewerId }, select: { mutedId: true } }),
    ]);
    const ids = new Set<string>();
    for (const b of blocks) ids.add(b.blockerId === viewerId ? b.blockedId : b.blockerId);
    for (const m of mutes) ids.add(m.mutedId);
    return [...ids];
  }

  /** People blocked in either direction (no muting): can't follow or message each other. */
  async blockedUserIds(userId: string): Promise<string[]> {
    const blocks = await this.prisma.block.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    });
    return blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId));
  }

  async isBlockedEitherWay(a?: string | null, b?: string | null) {
    if (!a || !b || a === b) return false;
    const count = await this.prisma.block.count({
      where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] },
    });
    return count > 0;
  }

  async block(blockerId: string, blockedId: string, reason?: string) {
    if (blockerId === blockedId) throw new BadRequestException("You can't block yourself.");
    const target = await this.prisma.user.findUnique({ where: { id: blockedId }, include: { profile: true } });
    if (!target) throw new NotFoundException('Sister not found.');

    await this.prisma.$transaction([
      this.prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId, blockedId } },
        update: { reason: reason?.trim() || null },
        create: { blockerId, blockedId, reason: reason?.trim() || null },
      }),
      // Following (and any requests) end both ways
      this.prisma.follow.deleteMany({
        where: { OR: [{ followerId: blockerId, followingId: blockedId }, { followerId: blockedId, followingId: blockerId }] },
      }),
      // Her notifications from them go away
      this.prisma.notification.deleteMany({ where: { recipientId: blockerId, actorId: blockedId } }),
    ]);
    return { message: `You blocked ${target.profile?.displayName || 'her'}.`, isBlocked: true };
  }

  async unblock(blockerId: string, blockedId: string) {
    await this.prisma.block.deleteMany({ where: { blockerId, blockedId } });
    return { message: 'Unblocked.', isBlocked: false };
  }

  async mute(muterId: string, mutedId: string) {
    if (muterId === mutedId) throw new BadRequestException("You can't mute yourself.");
    const target = await this.prisma.user.findUnique({ where: { id: mutedId }, include: { profile: true } });
    if (!target) throw new NotFoundException('Sister not found.');
    await this.prisma.mute.upsert({
      where: { muterId_mutedId: { muterId, mutedId } },
      update: {},
      create: { muterId, mutedId },
    });
    return { message: `You muted ${target.profile?.displayName || 'her'}. You won't see her posts.`, isMuted: true };
  }

  async unmute(muterId: string, mutedId: string) {
    await this.prisma.mute.deleteMany({ where: { muterId, mutedId } });
    return { message: 'Unmuted.', isMuted: false };
  }

  /** Settings: who she has blocked or muted */
  async listBlockedAndMuted(userId: string) {
    const [blocks, mutes] = await Promise.all([
      this.prisma.block.findMany({
        where: { blockerId: userId },
        orderBy: { createdAt: 'desc' },
        include: { blocked: { include: { profile: true } } },
      }),
      this.prisma.mute.findMany({
        where: { muterId: userId },
        orderBy: { createdAt: 'desc' },
        include: { muted: { include: { profile: true } } },
      }),
    ]);
    const card = (u: any) => ({
      userId: u.id,
      username: u.profile?.username || 'sister',
      displayName: u.profile?.displayName || 'Sister',
      avatarUrl: u.profile?.avatarUrl || null,
    });
    return {
      blocked: blocks.map((b) => card(b.blocked)),
      muted: mutes.map((m) => card(m.muted)),
    };
  }

  async relationshipFlags(viewerId: string, otherId: string) {
    const [iBlocked, theyBlocked, iMuted] = await Promise.all([
      this.prisma.block.count({ where: { blockerId: viewerId, blockedId: otherId } }),
      this.prisma.block.count({ where: { blockerId: otherId, blockedId: viewerId } }),
      this.prisma.mute.count({ where: { muterId: viewerId, mutedId: otherId } }),
    ]);
    return { isBlocked: iBlocked > 0, hasBlockedYou: theyBlocked > 0, isMuted: iMuted > 0 };
  }

  // ---------- Reports ----------

  async report(reporterId: string, dto: CreateReportDto) {
    if (!this.reportsByUser.hit(reporterId)) {
      throw new HttpException('You’ve sent a lot of reports. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }

    let reportedUserId: string | null = null;
    let snapshot = '';

    if (dto.targetType === 'post') {
      const post = await this.prisma.post.findUnique({ where: { id: dto.targetId } });
      if (!post) throw new NotFoundException('That post no longer exists.');
      reportedUserId = post.authorId;
      snapshot = post.content || '';
    } else if (dto.targetType === 'comment') {
      const comment = await this.prisma.comment.findUnique({ where: { id: dto.targetId } });
      if (!comment) throw new NotFoundException('That reply no longer exists.');
      reportedUserId = comment.authorId;
      snapshot = comment.content || '';
    } else if (dto.targetType === 'user') {
      const user = await this.prisma.user.findUnique({ where: { id: dto.targetId }, include: { profile: true } });
      if (!user) throw new NotFoundException('That account no longer exists.');
      reportedUserId = user.id;
      snapshot = `@${user.profile?.username || ''} · ${user.profile?.displayName || ''}\n${user.profile?.bio || ''}`;
    } else if (dto.targetType === 'message') {
      // Only messages in her own conversations can be reported
      const message = await this.prisma.message.findUnique({
        where: { id: dto.targetId },
        include: { conversation: { include: { participants: true } } },
      });
      if (!message || !message.conversation.participants.some((p) => p.userId === reporterId)) {
        throw new NotFoundException('That message no longer exists.');
      }
      reportedUserId = message.senderId;
      snapshot = message.content || '';
    }

    if (reportedUserId === reporterId) throw new BadRequestException("You can't report yourself.");

    // One open report per person per thing
    const existing = await this.prisma.report.findFirst({
      where: { reporterId, targetType: dto.targetType, targetId: dto.targetId, status: 'open' },
    });
    if (!existing) {
      await this.prisma.report.create({
        data: {
          reporterId,
          reportedUserId,
          targetType: dto.targetType,
          targetId: dto.targetId,
          reason: dto.reason,
          details: dto.details?.trim() || null,
          snapshot: snapshot.slice(0, 4000),
        },
      });
    }

    // Members say it's a scam: the app bans the websites in it by itself
    if (dto.reason === 'scam' && dto.targetType !== 'user') {
      await this.autoBanScamWebsites(dto.targetType, dto.targetId, snapshot);
    }

    // Several members reporting the same post or reply hides it until a moderator reviews it
    if (dto.targetType === 'post' || dto.targetType === 'comment') {
      const reporters = await this.prisma.report.findMany({
        where: { targetType: dto.targetType, targetId: dto.targetId, status: 'open', reporterId: { not: null } },
        distinct: ['reporterId'],
        select: { reporterId: true },
      });
      if (reporters.length >= AUTO_HIDE_AFTER) {
        if (dto.targetType === 'post') {
          await this.prisma.post.updateMany({ where: { id: dto.targetId, status: 'published' }, data: { status: 'under_review' } });
        } else {
          await this.prisma.comment.updateMany({ where: { id: dto.targetId, status: 'visible' }, data: { status: 'under_review' } });
        }
      }
    }

    return { message: 'Thank you. Our team will look at this. They won’t know you reported it.' };
  }

  /**
   * When 2 different members report the same post, reply or message as a scam, every website
   * linked in it is banned automatically (except big genuine sites), and other posts linking
   * to those websites are hidden until a moderator looks.
   */
  private async autoBanScamWebsites(targetType: string, targetId: string, text: string) {
    const scamReporters = await this.prisma.report.findMany({
      where: { targetType, targetId, reason: 'scam', status: 'open', reporterId: { not: null } },
      distinct: ['reporterId'],
      select: { reporterId: true },
    });
    if (scamReporters.length < 2) return;

    const sites = [...new Set(this.links.extractLinks(text).map((l) => registrableDomain(l.host.replace(/^@/, ''))))].filter(
      (d) => d && !isProtectedDomain(d),
    );
    for (const domain of sites) {
      await this.prisma.blockedDomain.upsert({
        where: { domain },
        update: {},
        create: { domain, reason: 'Banned automatically: reported as a scam by members' },
      });
      // Other posts already linking there are hidden for review
      await this.prisma.post.updateMany({
        where: { status: 'published', content: { contains: domain, mode: 'insensitive' } },
        data: { status: 'under_review' },
      });
      await this.prisma.report.create({
        data: {
          reporterId: null,
          targetType: 'link',
          targetId: domain,
          reason: 'scam_link',
          details: `Banned ${domain} automatically after members reported it as a scam. Posts linking to it are hidden until reviewed.`,
        },
      });
    }
    if (sites.length) this.links.clearBannedCache();
  }

  // ---------- Moderators ----------

  private assertModerator(role?: string) {
    if (!role || !MODERATOR_ROLES.includes(role)) {
      throw new ForbiddenException('Restricted to community safety moderators.');
    }
  }

  async listReports(role: string, status = 'open') {
    this.assertModerator(role);
    const reports = await this.prisma.report.findMany({
      where: status === 'all' ? {} : { status },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        reporter: { include: { profile: true } },
        reportedUser: { include: { profile: true } },
      },
    });

    // How many open reports each reported member has, to spot repeat problems
    const counts = await this.prisma.report.groupBy({
      by: ['reportedUserId'],
      where: { status: 'open', reportedUserId: { in: reports.map((r) => r.reportedUserId).filter(Boolean) as string[] } },
      _count: true,
    });
    const openFor = new Map(counts.map((c) => [c.reportedUserId, c._count]));
    const person = (u: any) =>
      u ? { id: u.id, username: u.profile?.username || 'sister', displayName: u.profile?.displayName || 'Sister', isSuspended: u.isSuspended } : null;

    return reports.map((r) => ({
      id: r.id,
      targetType: r.targetType,
      targetId: r.targetId,
      reason: r.reason,
      details: r.details,
      snapshot: r.snapshot,
      status: r.status,
      resolution: r.resolution,
      createdAt: r.createdAt,
      reviewedAt: r.reviewedAt,
      reporter: person(r.reporter),
      byApp: !r.reporterId && (r.reason === 'scam_link' || (r.details || '').startsWith(AUTOMATIC_CHECK_MARKER)),
      appCheck: r.reporterId ? null : r.reason === 'scam_link' ? 'link' : (r.details || '').startsWith(AUTOMATIC_CHECK_MARKER) ? 'safety' : null,
      reportedUser: person(r.reportedUser),
      // Only offer "Ban this website" when the website itself was the problem
      canBanWebsite: r.targetType === 'link' && Boolean(r.targetId) && !isProtectedDomain(r.targetId || '') && !(r.details || '').includes('scam wording'),
      openReportsAgainstUser: r.reportedUserId ? openFor.get(r.reportedUserId) || 0 : 0,
    }));
  }

  async resolveReport(role: string, moderatorId: string, reportId: string, action: string, note?: string) {
    this.assertModerator(role);
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('Report not found.');

    let resolution = '';
    if (action === 'dismiss') {
      // Nothing wrong: bring back anything hidden while waiting for review
      if (report.targetType === 'post' && report.targetId) {
        await this.prisma.post.updateMany({ where: { id: report.targetId, status: 'under_review' }, data: { status: 'published' } });
      }
      if (report.targetType === 'comment' && report.targetId) {
        await this.prisma.comment.updateMany({ where: { id: report.targetId, status: 'under_review' }, data: { status: 'visible' } });
      }
      // A website the app banned by itself turns out to be fine: lift the ban and bring posts back
      if (report.targetType === 'link' && report.targetId) {
        const ban = await this.prisma.blockedDomain.findUnique({ where: { domain: report.targetId } });
        if (ban?.reason?.startsWith('Banned automatically')) {
          await this.prisma.blockedDomain.delete({ where: { domain: report.targetId } });
          await this.prisma.post.updateMany({
            where: { status: 'under_review', content: { contains: report.targetId, mode: 'insensitive' } },
            data: { status: 'published' },
          });
          this.links.clearBannedCache();
        }
      }
      resolution = 'No rule broken';
    } else if (action === 'remove') {
      if (report.targetType === 'post' && report.targetId) {
        const post = await this.prisma.post.findUnique({
          where: { id: report.targetId },
          select: { author: { select: { email: true, profile: { select: { displayName: true } } } } },
        });
        await this.prisma.post.updateMany({ where: { id: report.targetId }, data: { status: 'removed' } });
        this.sendContentRemovedEmail(post?.author, 'post');
      } else if (report.targetType === 'comment' && report.targetId) {
        const comment = await this.prisma.comment.findUnique({
          where: { id: report.targetId },
          select: { author: { select: { email: true, profile: { select: { displayName: true } } } } },
        });
        await this.prisma.comment.updateMany({ where: { id: report.targetId }, data: { status: 'removed' } });
        this.sendContentRemovedEmail(comment?.author, 'reply');
      } else if (report.targetType === 'message' && report.targetId) {
        const message = await this.prisma.message.findUnique({
          where: { id: report.targetId },
          select: { sender: { select: { email: true, profile: { select: { displayName: true } } } } },
        });
        await this.prisma.message.updateMany({ where: { id: report.targetId }, data: { content: 'This message was removed by a moderator.' } });
        this.sendContentRemovedEmail(message?.sender, 'message');
      } else {
        throw new BadRequestException('There is no post, reply or message to remove for this report.');
      }
      resolution = 'Content removed';
    } else if (action === 'suspend') {
      if (!report.reportedUserId) throw new BadRequestException('That account no longer exists.');
      const target = await this.prisma.user.findUnique({
        where: { id: report.reportedUserId },
        include: { profile: true },
      });
      if (target && MODERATOR_ROLES.includes(target.role)) throw new BadRequestException("Team accounts can't be suspended here.");
      await this.prisma.user.update({
        where: { id: report.reportedUserId },
        data: { isSuspended: true, suspendedReason: 'Your account has been paused for breaking the Code of Conduct. Email hello@easeandbloom.org to appeal.' },
      });
      this.sendSuspensionEmail(target);
      resolution = 'Account suspended';
    } else if (action === 'ban_website') {
      const domain = report.targetType === 'link' ? report.targetId : null;
      if (!domain) throw new BadRequestException('This report has no website to ban.');
      await this.banWebsite(role, moderatorId, domain, note || 'Marked as a scam from a report');
      resolution = `Website banned (${domain})`;
    }

    // Close this report and any other open ones about the same thing
    await this.prisma.report.updateMany({
      where: report.targetId
        ? { status: 'open', targetType: report.targetType, targetId: report.targetId }
        : { id: reportId },
      data: {
        status: action === 'dismiss' ? 'dismissed' : 'actioned',
        resolution: note?.trim() ? `${resolution}: ${note.trim()}` : resolution,
        reviewedById: moderatorId,
        reviewedAt: new Date(),
      },
    });
    return { message: resolution };
  }

  async banWebsite(role: string, moderatorId: string, rawDomain: string, reason?: string) {
    this.assertModerator(role);
    const domain = rawDomain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) throw new BadRequestException('That doesn’t look like a website address.');
    if (isProtectedDomain(domain)) {
      throw new BadRequestException(`${domain} is a well-known genuine website, so it can't be banned. Remove the post or pause the account instead.`);
    }
    await this.prisma.blockedDomain.upsert({
      where: { domain },
      update: { reason: reason || null },
      create: { domain, reason: reason || null, addedById: moderatorId },
    });
    this.links.clearBannedCache();
    return { message: `${domain} is banned.` };
  }

  async listBannedWebsites(role: string) {
    this.assertModerator(role);
    return this.prisma.blockedDomain.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async unbanWebsite(role: string, domain: string) {
    this.assertModerator(role);
    await this.prisma.blockedDomain.deleteMany({ where: { domain } });
    this.links.clearBannedCache();
    return { message: `${domain} is allowed again.` };
  }

  /**
   * Safety email, always sent whatever her optional email choices are.
   * Best effort: never slows down or fails the moderator's action.
   */
  private sendSuspensionEmail(user: { email: string; profile?: { displayName?: string | null } | null } | null) {
    if (!user) return;
    const name = escapeHtml(user.profile?.displayName || 'there');
    this.mail
      .send({
        to: user.email,
        subject: 'Your Ease & Bloom account has been paused',
        text: `Hi ${user.profile?.displayName || 'there'},\n\nYour Ease & Bloom account has been paused for breaking the Code of Conduct.\n\nIf you think this is a mistake, email hello@easeandbloom.org to appeal.`,
        html: emailLayout(
          'Your account has been paused',
          `<p>Hi ${name},</p>
           <p>Your Ease &amp; Bloom account has been paused for breaking the Code of Conduct.</p>
           <p>If you think this is a mistake, email <a href="mailto:hello@easeandbloom.org" style="color:#E0399B">hello@easeandbloom.org</a> to appeal.</p>`,
        ),
      })
      .catch(() => undefined);
  }

  private sendContentRemovedEmail(
    author: { email: string; profile?: { displayName?: string | null } | null } | null | undefined,
    what: 'post' | 'reply' | 'message',
  ) {
    if (!author) return;
    const name = escapeHtml(author.profile?.displayName || 'there');
    const label = what === 'reply' ? 'reply' : what;
    this.mail
      .send({
        to: author.email,
        subject: `Your ${label} was removed from Ease & Bloom`,
        text: `Hi ${author.profile?.displayName || 'there'},\n\nA moderator removed your ${label} because it broke our Code of Conduct. You can read the Community Guidelines in the app.\n\nIf you think this is a mistake, email hello@easeandbloom.org.`,
        html: emailLayout(
          `Your ${label} was removed`,
          `<p>Hi ${name},</p>
           <p>A moderator removed your ${label} because it broke our Code of Conduct. You can read the Community Guidelines in the app.</p>
           <p>If you think this is a mistake, email <a href="mailto:hello@easeandbloom.org" style="color:#E0399B">hello@easeandbloom.org</a>.</p>`,
        ),
      })
      .catch(() => undefined);
  }
}
