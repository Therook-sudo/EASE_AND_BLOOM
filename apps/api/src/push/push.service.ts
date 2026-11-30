import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as webpush from 'web-push';
import { PrismaService, CreatedNotification } from '../prisma/prisma.service';
import { CHALLENGE, taskFor } from '../challenge/challenge-config';

/** Only these interrupt her with a phone alert. Likes and hugs stay in the app. */
const PUSH_EVENTS = new Set([
  'new_message',
  'reply_received',
  'mention',
  'follow_request',
  'connect_request',
  'follow_received',
  // December Challenge reminders reach phones only when CHALLENGE_PUSH_REMINDERS=true
  ...(CHALLENGE.pushReminders ? ['challenge_day', 'challenge_nudge'] : []),
]);

interface SubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/**
 * Web Push: alerts on her phone or computer even when the app is closed, plus
 * the unread count on the installed app icon.
 *
 * Needs VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY on the server
 * (generate with: npx web-push generate-vapid-keys). Without them push is
 * simply off and everything else keeps working.
 */
@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private readonly publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  private readonly privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  private enabled = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    if (!this.publicKey || !this.privateKey) {
      this.logger.warn('Push notifications are off: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY are not set.');
      return;
    }
    try {
      webpush.setVapidDetails(
        process.env.VAPID_SUBJECT || 'mailto:hello@easeandbloom.org',
        this.publicKey,
        this.privateKey,
      );
      this.enabled = true;
    } catch (err: any) {
      this.logger.error(`Push notifications are off: invalid VAPID keys (${err?.message || err}).`);
      return;
    }
    this.prisma.onNotificationCreated((n) => {
      if (!PUSH_EVENTS.has(n.eventType)) return;
      // In the background: a slow push service must never delay the action
      this.deliver(n).catch((err) =>
        this.logger.warn(`Push for ${n.eventType} failed: ${err?.message || err}`),
      );
    });
  }

  /** The app needs this to subscribe; null means push is not set up on the server. */
  getPublicKey() {
    return { publicKey: this.enabled ? this.publicKey : null };
  }

  async subscribe(userId: string, sub: SubscriptionInput) {
    if (!this.enabled) throw new BadRequestException('Notifications are not set up on the server yet.');
    if (!sub?.endpoint?.startsWith('https://') || !sub.keys?.p256dh || !sub.keys?.auth) {
      throw new BadRequestException('That notification subscription is not valid.');
    }
    // An endpoint belongs to one device; if someone else signs in there, it moves to them
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      update: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
      create: { userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    });
    return { subscribed: true };
  }

  async unsubscribe(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
    return { subscribed: false };
  }

  private async deliver(n: CreatedNotification) {
    const subs = await this.prisma.pushSubscription.findMany({ where: { userId: n.recipientId } });
    if (subs.length === 0) return;

    const recipient = await this.prisma.profile.findUnique({
      where: { userId: n.recipientId },
      select: { pushEnabled: true, quietHoursStart: true, quietHoursEnd: true },
    });
    if (recipient && recipient.pushEnabled === false) return;
    if (recipient && inQuietHours(recipient.quietHoursStart, recipient.quietHoursEnd)) return;

    const [unread, actor, url] = await Promise.all([
      this.prisma.notification.count({ where: { recipientId: n.recipientId, isRead: false } }),
      n.actorId
        ? this.prisma.profile.findUnique({
            where: { userId: n.actorId },
            select: { displayName: true, username: true },
          })
        : Promise.resolve(null),
      this.urlFor(n),
    ]);
    const name = actor?.displayName || 'A sister';

    // Never include what was written: the lock screen is not private.
    // Replies can be anonymous, so they never name the author.
    const text: Record<string, { title: string; body: string }> = {
      new_message: { title: 'New message', body: `${name} sent you a message` },
      reply_received: { title: 'New reply', body: 'Someone replied to your post' },
      mention: { title: 'You were mentioned', body: `${name} mentioned you` },
      follow_request: { title: 'New request', body: `${name} would like to connect` },
      connect_request: { title: 'New request', body: `${name} would like to connect` },
      follow_received: { title: 'New follower', body: `${name} followed you` },
      challenge_day: {
        title: `Day ${n.entityId} is live`,
        body: taskFor(Number(n.entityId))?.title || "Today's challenge task is ready",
      },
      challenge_nudge: { title: 'December Challenge', body: `There's still time to finish Day ${n.entityId} today.` },
    };
    const { title, body } = text[n.eventType] || { title: 'Ease & Bloom', body: 'You have something new' };

    const payload = JSON.stringify({ title, body, url, badge: unread, tag: `${n.eventType}:${n.entityId}` });

    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: 60 * 60 * 24 },
          );
        } catch (err: any) {
          // Gone or expired (app removed, permission revoked): forget it
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await this.prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
          } else {
            this.logger.warn(`Push to one device failed (${err?.statusCode || 'error'}).`);
          }
        }
      }),
    );
  }

  /** Where tapping the alert should take her. */
  private async urlFor(n: CreatedNotification): Promise<string> {
    if (n.entityType === 'challenge') return '/challenge';
    if (n.eventType === 'new_message') return n.actorId ? `/messages?user=${n.actorId}` : '/messages';
    if (n.eventType === 'follow_request' || n.eventType === 'connect_request') return '/messages?tab=requests';
    if (n.eventType === 'follow_received' && n.actorId) {
      const p = await this.prisma.profile.findUnique({ where: { userId: n.actorId }, select: { username: true } });
      return p?.username ? `/u/${p.username}` : '/';
    }
    if (n.entityType === 'post') return `/p/${n.entityId}`;
    if (n.entityType === 'comment') {
      const c = await this.prisma.comment.findUnique({ where: { id: n.entityId }, select: { postId: true } });
      return c ? `/p/${c.postId}` : '/';
    }
    return '/';
  }
}

/** True when it is currently inside her quiet hours (Lagos time, "HH:mm"; may wrap past midnight). */
function inQuietHours(start?: string | null, end?: string | null): boolean {
  if (!start || !end) return false;
  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + (m || 0);
  };
  // Lagos is UTC+1 all year
  const lagos = new Date(Date.now() + 60 * 60 * 1000);
  const now = lagos.getUTCHours() * 60 + lagos.getUTCMinutes();
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s === e) return false;
  return s < e ? now >= s && now < e : now >= s || now < e;
}
