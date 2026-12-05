import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateEmailPreferencesDto } from './dto/update-email-preferences.dto';

export interface EmailPreferencesView {
  displayName: string;
  emailCommunityActivity: boolean;
  emailWeeklyDigest: boolean;
}

@Injectable()
export class EmailPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  private view(user: {
    emailCommunityActivity: boolean;
    emailWeeklyDigest: boolean;
    profile?: { displayName?: string | null } | null;
  }): EmailPreferencesView {
    return {
      displayName: user.profile?.displayName || 'Sister',
      emailCommunityActivity: user.emailCommunityActivity,
      emailWeeklyDigest: user.emailWeeklyDigest,
    };
  }

  private readonly select = {
    emailCommunityActivity: true,
    emailWeeklyDigest: true,
    profile: { select: { displayName: true } },
  } as const;

  /** The secret in "Manage email preferences" links. Created once, then reused. */
  async ensureToken(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { emailPreferencesToken: true },
    });
    if (!user) throw new NotFoundException('Member not found.');
    if (user.emailPreferencesToken) return user.emailPreferencesToken;

    const token = randomBytes(32).toString('base64url');
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { emailPreferencesToken: token },
      select: { emailPreferencesToken: true },
    });
    return updated.emailPreferencesToken!;
  }

  async getForUser(userId: string): Promise<EmailPreferencesView> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: this.select });
    if (!user) throw new NotFoundException('Member not found.');
    return this.view(user);
  }

  async updateForUser(userId: string, dto: UpdateEmailPreferencesDto): Promise<EmailPreferencesView> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.emailCommunityActivity !== undefined
          ? { emailCommunityActivity: dto.emailCommunityActivity }
          : {}),
        ...(dto.emailWeeklyDigest !== undefined
          ? { emailWeeklyDigest: dto.emailWeeklyDigest }
          : {}),
      },
      select: this.select,
    });
    return this.view(user);
  }

  private async findByToken(token: string) {
    const user = token
      ? await this.prisma.user.findUnique({
          where: { emailPreferencesToken: token },
          select: { id: true, ...this.select },
        })
      : null;
    if (!user) {
      throw new NotFoundException(
        'This link is no longer valid. Please use a newer email from Ease & Bloom.',
      );
    }
    return user;
  }

  async getByToken(token: string): Promise<EmailPreferencesView> {
    return this.view(await this.findByToken(token));
  }

  async updateByToken(token: string, dto: UpdateEmailPreferencesDto): Promise<EmailPreferencesView> {
    const user = await this.findByToken(token);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        ...(dto.emailCommunityActivity !== undefined
          ? { emailCommunityActivity: dto.emailCommunityActivity }
          : {}),
        ...(dto.emailWeeklyDigest !== undefined
          ? { emailWeeklyDigest: dto.emailWeeklyDigest }
          : {}),
      },
      select: this.select,
    });
    return this.view(updated);
  }

  /**
   * One-click unsubscribe from an email link. Works without signing in, because
   * the link carries this member's secret token.
   */
  async unsubscribeByToken(
    token: string,
    list: 'activity' | 'digest' = 'digest',
  ): Promise<EmailPreferencesView & { message: string }> {
    const user = await this.findByToken(token);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data:
        list === 'activity'
          ? { emailCommunityActivity: false }
          : { emailWeeklyDigest: false },
      select: this.select,
    });
    return {
      message:
        list === 'activity'
          ? "You're unsubscribed from community activity emails."
          : "You're unsubscribed from the weekly digest.",
      ...this.view(updated),
    };
  }
}
