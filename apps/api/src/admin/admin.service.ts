import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { NoteStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService, emailLayout, escapeHtml } from '../mail/mail.service';
import { lagosDay, lagosDayAgo } from '../common/activity-day';

const MEMBERS_PAGE_SIZE = 25;

/**
 * Small, private analytics surface for the founder/admin desk.
 * Everything here is aggregate except the recent sign-ups list (member emails
 * are only ever shown to admins, which is the point of the dashboard).
 */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  private startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /**
   * Active members, from the one-row-per-member-per-day activity log.
   * "Active" = opened the app while signed in. "Contributors" = also posted,
   * replied, reacted, voted or sent a message.
   */
  private async getActivity(now: Date) {
    const today = lagosDay(now);
    const day7 = lagosDayAgo(6, now); // today + the 6 days before = 7 days
    const day30 = lagosDayAgo(29, now);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [activeToday, weekRows, monthRows, perDay, firstDay, posters, repliers, reactors, voters, senders] =
      await Promise.all([
        this.prisma.userActiveDay.count({ where: { day: today } }),
        this.prisma.userActiveDay.findMany({ where: { day: { gte: day7 } }, distinct: ['userId'], select: { userId: true } }),
        this.prisma.userActiveDay.findMany({ where: { day: { gte: day30 } }, distinct: ['userId'], select: { userId: true } }),
        this.prisma.userActiveDay.groupBy({ by: ['day'], where: { day: { gte: day30 } }, _count: { _all: true } }),
        this.prisma.userActiveDay.aggregate({ _min: { day: true } }),
        this.prisma.post.findMany({ where: { createdAt: { gte: weekAgo } }, distinct: ['authorId'], select: { authorId: true } }),
        this.prisma.comment.findMany({ where: { createdAt: { gte: weekAgo } }, distinct: ['authorId'], select: { authorId: true } }),
        this.prisma.reaction.findMany({ where: { createdAt: { gte: weekAgo } }, distinct: ['userId'], select: { userId: true } }),
        this.prisma.pollVote.findMany({ where: { createdAt: { gte: weekAgo } }, distinct: ['userId'], select: { userId: true } }),
        this.prisma.message.findMany({ where: { createdAt: { gte: weekAgo } }, distinct: ['senderId'], select: { senderId: true } }),
      ]);

    const contributors = new Set<string>([
      ...posters.map((r) => r.authorId),
      ...repliers.map((r) => r.authorId),
      ...reactors.map((r) => r.userId),
      ...voters.map((r) => r.userId),
      ...senders.map((r) => r.senderId),
    ]);

    // 30-day series of daily active members (oldest → newest), zero-filled
    const countByDay = new Map(perDay.map((r) => [r.day, r._count._all]));
    const series: Array<{ date: string; count: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const day = lagosDayAgo(i, now);
      series.push({ date: day, count: countByDay.get(day) || 0 });
    }

    // Stickiness = average daily actives ÷ monthly actives, over finished days
    // since tracking began (today is still in progress, so it is left out).
    const trackingSince = firstDay._min.day || null;
    const finishedDays = series.filter((d) => d.date !== today && trackingSince && d.date >= trackingSince);
    const avgDaily = finishedDays.length
      ? finishedDays.reduce((sum, d) => sum + d.count, 0) / finishedDays.length
      : 0;
    const active30Days = monthRows.length;

    return {
      trackingSince,
      daysTracked: trackingSince ? series.filter((d) => d.date >= trackingSince).length : 0,
      activeToday,
      active7Days: weekRows.length,
      active30Days,
      averageDaily: Math.round(avgDaily * 10) / 10,
      stickinessPercent: active30Days && finishedDays.length ? Math.round((avgDaily / active30Days) * 100) : null,
      contributors7Days: contributors.size,
      series,
    };
  }

  async getOverview() {
    const now = new Date();
    const today = this.startOfToday();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      users,
      signupsToday,
      signups7d,
      signups30d,
      quizVerified,
      posts,
      comments,
      conversations,
      messages,
      communities,
      openReports,
      recentSignups,
      recentUsers,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: today } } }),
      this.prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      this.prisma.user.count({ where: { createdAt: { gte: monthAgo } } }),
      this.prisma.user.count({ where: { quizVerified: true } }),
      this.prisma.post.count({ where: { status: 'published' } }),
      this.prisma.comment.count(),
      this.prisma.conversation.count(),
      this.prisma.message.count(),
      this.prisma.community.count(),
      this.prisma.report.count({ where: { status: 'open' } }),
      this.prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 15,
        select: {
          id: true,
          email: true,
          createdAt: true,
          quizVerified: true,
          isSuspended: true,
          hasPassword: true,
          profile: { select: { username: true, displayName: true } },
        },
      }),
      this.prisma.user.findMany({
        where: { createdAt: { gte: monthAgo } },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const activity = await this.getActivity(now);

    // 30-day sign-up series (oldest → newest), zero-filled so the chart has a shape
    const series: Array<{ date: string; count: number }> = [];
    const byDay = new Map<string, number>();
    for (const u of recentUsers) {
      const key = u.createdAt.toISOString().slice(0, 10);
      byDay.set(key, (byDay.get(key) || 0) + 1);
    }
    for (let i = 29; i >= 0; i--) {
      const day = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = day.toISOString().slice(0, 10);
      series.push({ date: key, count: byDay.get(key) || 0 });
    }

    return {
      mailConfigured: this.mail.isConfigured,
      generatedAt: now.toISOString(),
      activity,
      totals: {
        users,
        posts,
        comments,
        conversations,
        messages,
        communities,
        openReports,
        quizVerified,
      },
      signups: {
        today: signupsToday,
        last7Days: signups7d,
        last30Days: signups30d,
        series,
      },
      recentSignups: recentSignups.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.profile?.displayName || null,
        username: u.profile?.username || null,
        createdAt: u.createdAt,
        quizVerified: u.quizVerified,
        isSuspended: u.isSuspended,
        hasPassword: u.hasPassword,
      })),
    };
  }

  /**
   * What members love, last 30 days, as totals only: no individual member's
   * likes are listed. Engagement = likes + hugs + replies.
   */
  async getInsights() {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [posts, reactions, comments] = await Promise.all([
      this.prisma.post.findMany({
        where: { status: 'published', createdAt: { gte: since } },
        select: {
          id: true,
          content: true,
          isAnonymous: true,
          mediaUrls: true,
          likesCount: true,
          hugsCount: true,
          commentsCount: true,
          createdAt: true,
          poll: { select: { id: true } },
          community: { select: { name: true, iconEmoji: true } },
          tags: { select: { tag: { select: { name: true } } } },
          author: { select: { profile: { select: { displayName: true } } } },
        },
      }),
      this.prisma.reaction.findMany({
        where: { createdAt: { gte: since }, reactionType: { in: ['like', 'hug_support'] } },
        select: { createdAt: true },
      }),
      this.prisma.comment.findMany({
        where: { createdAt: { gte: since }, status: 'visible' },
        select: { createdAt: true },
      }),
    ]);

    const engagement = (p: (typeof posts)[number]) => p.likesCount + p.hugsCount + p.commentsCount;
    const kindOf = (p: (typeof posts)[number]) => {
      if (p.poll) return 'Poll';
      const media = p.mediaUrls[0] || '';
      if (/\.(webm|mp3|m4a|mp4|ogg|wav|aac)($|\?)|^data:audio/i.test(media)) return 'Voice note';
      if (/\.(pdf|epub)($|\?)/i.test(media)) return 'Book';
      if (media) return 'Photo';
      return 'Text only';
    };

    // Group posts by a label and rank by total engagement
    const rank = (labelsOf: (p: (typeof posts)[number]) => string[]) => {
      const map = new Map<string, { label: string; posts: number; engagement: number }>();
      for (const p of posts) {
        for (const label of labelsOf(p)) {
          const row = map.get(label) || { label, posts: 0, engagement: 0 };
          row.posts += 1;
          row.engagement += engagement(p);
          map.set(label, row);
        }
      }
      return [...map.values()]
        .map((r) => ({ ...r, perPost: r.posts ? Math.round((r.engagement / r.posts) * 10) / 10 : 0 }))
        .sort((a, b) => b.engagement - a.engagement);
    };

    // When members are active (Lagos time), from likes, hugs and replies
    const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
    for (const { createdAt } of [...reactions, ...comments]) {
      const lagosHour = (createdAt.getUTCHours() + 1) % 24;
      byHour[lagosHour].count += 1;
    }

    const topPosts = [...posts]
      .sort((a, b) => engagement(b) - engagement(a))
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        snippet: p.content.slice(0, 140),
        by: p.isAnonymous ? 'Anonymous' : p.author?.profile?.displayName || 'A member',
        community: p.community ? `${p.community.iconEmoji} ${p.community.name}` : null,
        likes: p.likesCount,
        hugs: p.hugsCount,
        replies: p.commentsCount,
        kind: kindOf(p),
      }));

    return {
      periodDays: 30,
      totals: {
        posts: posts.length,
        likesAndHugs: reactions.length,
        replies: comments.length,
      },
      topics: rank((p) => p.tags.map((t) => t.tag.name)).slice(0, 10),
      communities: rank((p) => (p.community ? [`${p.community.iconEmoji} ${p.community.name}`] : ['Main feed'])).slice(0, 10),
      postKinds: rank((p) => [kindOf(p)]),
      topPosts,
      activeHours: byHour,
    };
  }

  /** Every member, newest first, searchable by email, @username or display name. */
  async listMembers(rawSearch?: string, rawPage?: string, rawSort?: string) {
    const page = Math.max(1, parseInt(rawPage || '1', 10) || 1);
    const search = (rawSearch || '').trim();
    const handle = search.replace(/^@/, '');

    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { profile: { username: { contains: handle, mode: 'insensitive' } } },
            { profile: { displayName: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {};

    // newest: sign-up order · active: most recently seen first · quiet: longest unseen first
    const orderBy: Prisma.UserOrderByWithRelationInput[] =
      rawSort === 'active'
        ? [{ lastSeenAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }]
        : rawSort === 'quiet'
          ? [{ lastSeenAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }]
          : [{ createdAt: 'desc' }];

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: orderBy,
        skip: (page - 1) * MEMBERS_PAGE_SIZE,
        take: MEMBERS_PAGE_SIZE,
        select: {
          id: true,
          email: true,
          role: true,
          quizVerified: true,
          isSuspended: true,
          createdAt: true,
          lastSeenAt: true,
          profile: { select: { username: true, displayName: true, avatarUrl: true } },
          _count: { select: { posts: true } },
        },
      }),
    ]);

    return {
      total,
      page,
      pageSize: MEMBERS_PAGE_SIZE,
      members: users.map((u) => ({
        id: u.id,
        email: u.email,
        role: u.role,
        quizVerified: u.quizVerified,
        isSuspended: u.isSuspended,
        createdAt: u.createdAt,
        lastSeenAt: u.lastSeenAt,
        username: u.profile?.username || null,
        displayName: u.profile?.displayName || null,
        avatarUrl: u.profile?.avatarUrl || null,
        posts: u._count.posts,
      })),
    };
  }

  /** Founder-only: make someone a moderator, crisis lead, founder, or back to member. */
  async setMemberRole(actorId: string, targetId: string, role: Role) {
    if (actorId === targetId) {
      throw new BadRequestException('You cannot change your own role.');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, role: true },
    });
    if (!target) throw new NotFoundException('Member not found.');

    // Never leave the community without a founder account.
    if (target.role === 'SUPER_ADMIN' && role !== 'SUPER_ADMIN') {
      const otherFounders = await this.prisma.user.count({
        where: { role: 'SUPER_ADMIN', id: { not: targetId } },
      });
      if (otherFounders === 0) {
        throw new BadRequestException('There must always be at least one founder account.');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: targetId },
      data: { role },
      select: { id: true, role: true },
    });
    return { ...updated, message: `Role updated to ${updated.role}.` };
  }

  /**
   * Suspend or restore a member directly (not only from a report). A suspended
   * member is signed out on her next request and cannot sign back in.
   * Team accounts must first be set back to Member.
   */
  async setMemberSuspension(actorId: string, targetId: string, suspended: boolean, reason?: string) {
    if (actorId === targetId) {
      throw new BadRequestException('You cannot suspend your own account.');
    }
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, role: true, email: true, profile: { select: { displayName: true } } },
    });
    if (!target) throw new NotFoundException('Member not found.');
    if (suspended && target.role !== 'MEMBER') {
      throw new BadRequestException('Team accounts cannot be suspended. Change her role to Member first.');
    }

    const note = (reason || '').trim();
    const updated = await this.prisma.user.update({
      where: { id: targetId },
      data: suspended
        ? {
            isSuspended: true,
            suspendedReason:
              'Your account has been paused for breaking the Code of Conduct. Email hello@easeandbloom.org to appeal.' +
              (note ? ` Reason: ${note}` : ''),
          }
        : { isSuspended: false, suspendedReason: null },
      select: { id: true, isSuspended: true },
    });

    // Suspension notice: always sent, whatever her optional email choices are.
    if (suspended) {
      const name = escapeHtml(target.profile?.displayName || 'there');
      this.mail
        .send({
          to: target.email,
          subject: 'Your Ease & Bloom account has been paused',
          text: `Hi ${target.profile?.displayName || 'there'},\n\nYour Ease & Bloom account has been paused for breaking the Code of Conduct.${note ? ` Reason: ${note}` : ''}\n\nIf you think this is a mistake, email hello@easeandbloom.org to appeal.`,
          html: emailLayout(
            'Your account has been paused',
            `<p>Hi ${name},</p>
             <p>Your Ease &amp; Bloom account has been paused for breaking the Code of Conduct.${note ? ` Reason: ${escapeHtml(note)}` : ''}</p>
             <p>If you think this is a mistake, email <a href="mailto:hello@easeandbloom.org" style="color:#E0399B">hello@easeandbloom.org</a> to appeal.</p>`,
          ),
        })
        .catch(() => undefined);
    }

    return {
      ...updated,
      message: suspended ? 'Account suspended.' : 'Account restored. She can sign in again.',
    };
  }

  /** Community Notes for staff oversight, newest first, optionally by status. */
  async listNotes(rawStatus?: string) {
    const status = Object.values(NoteStatus).includes(rawStatus as NoteStatus)
      ? (rawStatus as NoteStatus)
      : undefined;

    const [counts, notes] = await Promise.all([
      this.prisma.communityNote.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.communityNote.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          summary: true,
          sourceUrl: true,
          classification: true,
          status: true,
          helpfulScore: true,
          createdAt: true,
          author: { select: { profile: { select: { username: true, displayName: true } } } },
          post: { select: { id: true, content: true } },
          ratings: { select: { rating: true } },
        },
      }),
    ]);

    const byStatus: Record<string, number> = {};
    for (const row of counts) byStatus[row.status] = row._count._all;

    return {
      counts: {
        NEEDS_MORE_RATINGS: byStatus.NEEDS_MORE_RATINGS || 0,
        CURRENTLY_RATED_HELPFUL: byStatus.CURRENTLY_RATED_HELPFUL || 0,
        NOT_HELPFUL: byStatus.NOT_HELPFUL || 0,
      },
      notes: notes.map((n) => ({
        id: n.id,
        summary: n.summary,
        sourceUrl: n.sourceUrl,
        classification: n.classification,
        status: n.status,
        helpfulScore: n.helpfulScore,
        createdAt: n.createdAt,
        authorName: n.author?.profile?.displayName || 'A member',
        authorHandle: n.author?.profile?.username || null,
        postId: n.post.id,
        postSnippet: n.post.content.slice(0, 220),
        ratings: {
          total: n.ratings.length,
          helpful: n.ratings.filter((r) => r.rating === 'HELPFUL').length,
          somewhat: n.ratings.filter((r) => r.rating === 'SOMEWHAT_HELPFUL').length,
          notHelpful: n.ratings.filter((r) => r.rating === 'NOT_HELPFUL').length,
        },
      })),
    };
  }

  /** Remove a note that breaks the guidelines (spam, abuse, a bad source). */
  async removeNote(noteId: string) {
    const note = await this.prisma.communityNote.findUnique({ where: { id: noteId }, select: { id: true } });
    if (!note) throw new NotFoundException('Note not found.');
    await this.prisma.communityNote.delete({ where: { id: noteId } });
    return { id: noteId, message: 'Note removed.' };
  }

  /** Send a test email to the signed-in admin so "forgot password" can be verified end-to-end. */
  async sendTestEmail(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, profile: { select: { displayName: true } } },
    });
    if (!user) throw new NotFoundException('Account not found.');

    const sent = await this.mail.send({
      to: user.email,
      subject: 'Ease & Bloom test email',
      text: 'This is a test email from your admin dashboard. If you can read this, password-reset emails will be delivered too.',
      html: '<p>This is a test email from your admin dashboard.</p><p>If you can read this, password-reset emails will be delivered too.</p>',
    });

    return {
      sent,
      configured: this.mail.isConfigured,
      error: sent ? null : this.mail.lastSendError,
      to: user.email,
      message: sent
        ? 'Test email sent, check the inbox (and spam folder).'
        : this.mail.isConfigured
          ? `The email service rejected the message. ${this.mail.lastSendError || 'Check the API logs for details.'}`
          : 'Email is not configured on the server yet. Add RESEND_API_KEY (and MAIL_FROM) to the API environment, then redeploy.',
    };
  }
}
