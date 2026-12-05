import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService, emailLayout, escapeHtml } from '../mail/mail.service';
import { appPublicUrl } from '../common/app-url';
import { BRAND_NAME } from '../common/brand';
import { EmailPreferencesService } from './email-preferences.service';

export interface EmailMember {
  id: string;
  email: string;
  profile?: { displayName?: string | null } | null;
}

export interface ActivityEmailItem {
  eventType: string;
  actorName: string;
}

export interface DigestEmailPost {
  id: string;
  content: string;
  authorName: string;
}

const ACTIVITY_SENTENCES: Record<string, (who: string) => string> = {
  like_received: (who) => `${who} sent you love`,
  reply_received: (who) => `${who} replied to your post`,
  note_verified: (who) => `${who} added community context to your post`,
  mention: (who) => `${who} tagged you in a post`,
  follow_received: (who) => `${who} started following you`,
  follow_request: (who) => `${who} wants to follow you`,
  follow_accepted: (who) => `${who} accepted your follow`,
  connect_request: (who) => `${who} wants to connect with you`,
  connect_accepted: (who) => `${who} accepted your request`,
};

/**
 * The welcome email and the two optional emails. The welcome is an account
 * email, always sent once; the other two carry a "Manage email preferences"
 * link (and the digest an "Unsubscribe" link) that works without signing in.
 */
@Injectable()
export class EmailSenderService {
  constructor(
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly preferences: EmailPreferencesService,
  ) {}

  private appUrl() {
    return appPublicUrl(this.config);
  }

  private async manageUrl(userId: string) {
    const token = await this.preferences.ensureToken(userId);
    return `${this.appUrl()}/email-preferences/${token}`;
  }

  private who(names: string[]) {
    if (names.length === 0) return 'A sister';
    if (names.length === 1) return names[0];
    const others = names.length - 1;
    return `${names[0]} and ${others} other${others === 1 ? '' : 's'}`;
  }

  private activityLines(items: ActivityEmailItem[]) {
    const namesByType = new Map<string, string[]>();
    for (const item of items) {
      const names = namesByType.get(item.eventType) || [];
      if (!names.includes(item.actorName)) names.push(item.actorName);
      namesByType.set(item.eventType, names);
    }

    const lines: string[] = [];
    for (const [eventType, names] of namesByType) {
      const sentence = ACTIVITY_SENTENCES[eventType];
      if (sentence) lines.push(sentence(this.who(names)));
    }
    return lines;
  }

  /**
   * Sent once, right after an account is created by password or Google. It is
   * an account email, so it is sent whatever her optional choices are; it says
   * where those choices live and how quiet hours work.
   */
  async sendWelcome(user: EmailMember): Promise<boolean> {
    const firstName = (user.profile?.displayName || '').trim().split(/\s+/)[0] || 'there';
    const manage = await this.manageUrl(user.id);
    const app = this.appUrl();

    return this.mail.send({
      to: user.email,
      subject: `Welcome to ${BRAND_NAME}, Bloomer`,
      text: `Hi ${firstName},

Welcome to ${BRAND_NAME}! We are so happy you're here.

This is a space made for women like you. A place to talk about your health, your body and your mind without shame or judgment. Whatever brought you here today, you don't have to figure it all out alone.

Take your time to look around, ask your questions and connect with other Bloomers. There's no right or wrong way to start. Just come as you are.

We can't wait to grow with you.

With love,
The ${BRAND_NAME} Team

Open the sanctuary feed: ${app}

Manage email preferences: ${manage}`,
      html: emailLayout(
        `Welcome to ${escapeHtml(BRAND_NAME)}`,
        `<p>Hi ${escapeHtml(firstName)},</p>
         <p>Welcome to ${escapeHtml(BRAND_NAME)}! We are so happy you're here.</p>
         <p>This is a space made for women like you. A place to talk about your health, your body and your mind without shame or judgment. Whatever brought you here today, you don't have to figure it all out alone.</p>
         <p>Take your time to look around, ask your questions and connect with other Bloomers. There's no right or wrong way to start. Just come as you are.</p>
         <p>We can't wait to grow with you.</p>
         <p>With love,<br>The ${escapeHtml(BRAND_NAME)} Team</p>
         <p style="padding:8px 0"><a href="${app}" style="display:inline-block;background:#FE6CC5;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px">Open the sanctuary</a></p>`,
        {
          note: 'Notifications and optional emails wait during your quiet hours (10pm–8am by default); you can change them in Settings. This one-time welcome is part of setting up your account.',
          links: [{ label: 'Manage email preferences', url: manage }],
        },
      ),
    });
  }

  async sendCommunityActivity(user: EmailMember, items: ActivityEmailItem[]): Promise<boolean> {
    const name = user.profile?.displayName || 'there';
    const lines = this.activityLines(items);
    if (!lines.length) return false;

    const manage = await this.manageUrl(user.id);
    const app = this.appUrl();

    return this.mail.send({
      to: user.email,
      subject: `A little love from your sisters on ${BRAND_NAME}`,
      text: `Hi ${name},\n\n${lines.map((line) => `• ${line}`).join('\n')}\n\nOpen ${BRAND_NAME}: ${app}\n\nYou're getting this because you chose community activity emails.\nManage email preferences: ${manage}`,
      html: emailLayout(
        'A little love from your sisters',
        `<p>Hi ${escapeHtml(name)},</p>
         <ul style="padding-left:18px;margin:8px 0">${lines
           .map((line) => `<li style="margin:6px 0">${escapeHtml(line)}</li>`)
           .join('')}</ul>
         <p style="padding:8px 0"><a href="${app}" style="display:inline-block;background:#FE6CC5;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px">Open ${escapeHtml(BRAND_NAME)}</a></p>`,
        {
          note: "You're getting this because you chose community activity emails.",
          links: [{ label: 'Manage email preferences', url: manage }],
        },
      ),
    });
  }

  async sendWeeklyDigest(user: EmailMember, posts: DigestEmailPost[]): Promise<boolean> {
    if (!posts.length) return false;

    const name = user.profile?.displayName || 'there';
    const manage = await this.manageUrl(user.id);
    const unsubscribe = `${manage}?unsubscribe=digest`;
    const app = this.appUrl();

    const textPosts = posts
      .map((post) => `• “${post.content}” — ${post.authorName}\n  ${app}/p/${post.id}`)
      .join('\n\n');

    const htmlPosts = posts
      .map(
        (post) =>
          `<p style="margin:12px 0"><a href="${app}/p/${post.id}" style="color:#2C2623;text-decoration:none"><b>“${escapeHtml(post.content)}”</b></a><br><span style="font-size:12px;color:#9C918A">${escapeHtml(post.authorName)}</span></p>`,
      )
      .join('');

    return this.mail.send({
      to: user.email,
      subject: `Your weekly ${BRAND_NAME} digest`,
      text: `Hi ${name},\n\nA gentle look back at this week in the sanctuary:\n\n${textPosts}\n\nOpen ${BRAND_NAME}: ${app}\n\nYou're getting the weekly digest because you chose it.\nManage email preferences: ${manage}\nUnsubscribe: ${unsubscribe}`,
      html: emailLayout(
        'Your week in the sanctuary',
        `<p>Hi ${escapeHtml(name)},</p>
         <p>A gentle look back at this week:</p>
         ${htmlPosts}
         <p style="padding:8px 0"><a href="${app}" style="display:inline-block;background:#FE6CC5;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px">Open ${escapeHtml(BRAND_NAME)}</a></p>`,
        {
          note: "You're getting the weekly digest because you chose it.",
          links: [
            { label: 'Manage email preferences', url: manage },
            { label: 'Unsubscribe', url: unsubscribe },
          ],
        },
      ),
    });
  }
}
