import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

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
