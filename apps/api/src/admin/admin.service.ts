import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { NoteStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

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

  /** Every member, newest first, searchable by email, @username or display name. */
  async listMembers(rawSearch?: string, rawPage?: string) {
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

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * MEMBERS_PAGE_SIZE,
        take: MEMBERS_PAGE_SIZE,
        select: {
          id: true,
          email: true,
          role: true,
          quizVerified: true,
          isSuspended: true,
          createdAt: true,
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
        ? 'Test email sent — check the inbox (and spam folder).'
        : this.mail.isConfigured
          ? `The email service rejected the message. ${this.mail.lastSendError || 'Check the API logs for details.'}`
          : 'Email is not configured on the server yet. Add RESEND_API_KEY (and MAIL_FROM) to the API environment, then redeploy.',
    };
  }
}
