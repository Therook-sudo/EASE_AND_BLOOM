import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { taskFor } from '../challenge/challenge-config';

export type NotificationEventType =
  | 'like_received'
  | 'reply_received'
  | 'note_verified'
  | 'new_message'
  | 'follow_received'
  | 'follow_request'
  | 'follow_accepted'
  | 'connect_request'
  | 'connect_accepted'
  | 'mention';

/** Events that always show on their own line (never folded into a batch). */
const INDIVIDUAL_EVENTS = new Set([
  'new_message',
  'follow_received',
  'follow_request',
  'follow_accepted',
  'connect_request',
  'connect_accepted',
  'mention',
  'challenge_day',
  'challenge_nudge',
]);

/**
 * Gentle Notification Engine
 *
 * Design rules (mirrors the product spec):
 *  - 1-on-1 DMs are URGENT: they always surface individually and immediately.
 *  - Social signals (likes, replies, note consensus) are batchable: multiple
 *    events of the same type are folded into one calm summary line.
 *  - Non-urgent events created during the recipient's quiet hours
 *    (default 22:00 -> 08:00) are marked `heldByQuietHours` so the client can
 *    show "held overnight" instead of pinging.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Create a notification row (skips self-actions and missing recipients). */
  async notify(params: {
    recipientId: string;
    actorId: string;
    eventType: NotificationEventType;
    entityType: string;
    entityId: string;
  }): Promise<void> {
    if (params.recipientId === params.actorId) return;

    const recipient = await this.prisma.user.findUnique({
      where: { id: params.recipientId },
      select: { id: true },
    });
    if (!recipient) return;

    await this.prisma.notification.create({
      data: {
        recipientId: params.recipientId,
        actorId: params.actorId,
        eventType: params.eventType,
        entityType: params.entityType,
        entityId: params.entityId,
      },
    });
  }

  async getMyNotifications(userId: string) {
    const rows = await this.prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: { createdAt: 'desc' },
      take: 60,
    });

    // Hydrate actor profiles (schema stores actor as an id, not a relation)
    const actorIds = [...new Set(rows.map((r) => r.actorId).filter(Boolean))];
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          include: { profile: true },
        })
      : [];
    const actorMap = new Map(actors.map((a) => [a.id, a]));
    const hydrated = rows.map((r) => ({
      ...r,
      actor: r.actorId ? actorMap.get(r.actorId) || null : null,
    }));

    // Older rows point at a comment (or a community note), not the post. Resolve
    // those ids so every notification can still open the right conversation.
    const commentIds = [
      ...new Set(
        hydrated.filter((r) => r.entityType === 'comment').map((r) => r.entityId),
      ),
    ];
    const noteIds = [
      ...new Set(
        hydrated.filter((r) => r.entityType === 'community_note').map((r) => r.entityId),
      ),
    ];
    const [commentRows, noteRows] = await Promise.all([
      commentIds.length
        ? this.prisma.comment.findMany({
            where: { id: { in: commentIds } },
            select: { id: true, postId: true },
          })
        : Promise.resolve([]),
      noteIds.length
        ? this.prisma.communityNote.findMany({
            where: { id: { in: noteIds } },
            select: { id: true, postId: true },
          })
        : Promise.resolve([]),
    ]);
    const commentToPost = new Map(commentRows.map((c) => [c.id, c.postId]));
    const noteToPost = new Map(noteRows.map((n) => [n.id, n.postId]));

    const postIdFor = (row: (typeof hydrated)[number]): string | null => {
      if (row.entityType === 'post') return row.entityId;
      if (row.entityType === 'comment') return commentToPost.get(row.entityId) || null;
      if (row.entityType === 'community_note') return noteToPost.get(row.entityId) || null;
      return null;
    };

    /** Where tapping a notification should take her. */
    const hrefFor = (row: (typeof hydrated)[number]): string | undefined => {
      if (row.eventType === 'follow_request' || row.eventType === 'connect_request') {
        return '/messages?tab=requests';
      }
      if (row.eventType === 'follow_received') {
        const username = row.actor?.profile?.username;
        return username ? `/u/${username}` : undefined;
      }
      if (
        row.eventType === 'reply_received' ||
        row.eventType === 'like_received' ||
        row.eventType === 'mention' ||
        row.eventType === 'note_verified'
      ) {
        const postId = postIdFor(row);
        return postId ? `/p/${postId}` : undefined;
      }
      if (row.entityType === 'challenge') return '/challenge';
      if (row.actorId) return `/messages?user=${row.actorId}`;
      return undefined;
    };

    const unreadCount = rows.filter((r) => !r.isRead).length;

    // Urgent rows (DMs) render individually; social ones are batched by type.
    const urgent = hydrated.filter(
      (r) => INDIVIDUAL_EVENTS.has(r.eventType) || r.entityType === 'direct_message',
    );
    const socialRows = hydrated.filter((r) => !urgent.includes(r));    const batchTypes: Record<string, string> = {
      like_received: 'sent you some love',
      reply_received: 'replied to your post',
      note_verified: 'added community context',
    };

    const batches = new Map<string, typeof socialRows>();
    for (const row of socialRows) {
      const key = row.eventType;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key)!.push(row);
    }

    const items: Array<{
      id: string;
      type: 'urgent' | 'batch';
      title: string;
      body?: string;
      actorCount: number;
      isRead: boolean;
      heldByQuietHours: boolean;
      createdAt: Date;
      entityType: string;
      entityId: string;
      eventType: string;
      /** Where tapping the notification takes her (if anywhere) */
      href?: string;
    }> = [];

    for (const row of urgent) {
      const actorName = row.actor?.profile?.displayName || 'A sister';
      const titles: Record<string, string> = {
        new_message: `${actorName} sent you a direct message`,
        follow_received: `${actorName} followed you`,
        follow_request: `${actorName} wants to follow you`,
        follow_accepted: `${actorName} accepted your follow. You can message each other now`,
        connect_request: `${actorName} wants to connect with you`,
        connect_accepted: `${actorName} accepted your request. You can message her now`,
        mention: `${actorName} tagged you in a post`,
        challenge_day: `Day ${row.entityId} is live: ${taskFor(Number(row.entityId))?.title || 'see today\'s task'}`,
        challenge_nudge: `There's still time to finish Day ${row.entityId} today.`,
      };
      const bodies: Record<string, string> = {
        follow_request: 'Accept to connect and message each other.',
        mention: 'Tap to open the post.',
        challenge_day: 'Tap to open your challenge page.',
        challenge_nudge: 'Tap to open your challenge page.',
        reply_received: 'Tap to open the conversation.',
        like_received: 'Tap to open the post.',
      };
      const href = hrefFor(row);
      items.push({
        id: row.id,
        type: 'urgent',
        title: titles[row.eventType] || `${actorName} notified you`,
        body: bodies[row.eventType],
        eventType: row.eventType,
        href,
        actorCount: 1,
        isRead: row.isRead,
        heldByQuietHours: false,
        createdAt: row.createdAt,
        entityType: row.entityType,
        entityId: row.entityId,
      });
    }

    for (const [eventType, grouped] of batches.entries()) {
      if (grouped.length === 0) continue;
      const actors = grouped
        .map((r) => r.actor?.profile?.displayName || 'A sister')
        .filter((name, idx, arr) => arr.indexOf(name) === idx);
      const label =
        batchTypes[eventType] ||
        (eventType === 'hug_received' ? 'sent you warm hugs' : 'interacted with you');

      let title: string;
      if (actors.length === 1) {
        title = `${actors[0]} ${label}`;
      } else if (actors.length === 2) {
        title = `${actors[0]} and ${actors[1]} ${label}`;
      } else {
        title = `${actors[0]} and ${actors.length - 1} others ${label}`;
      }

      const mostRecent = grouped[0];
      items.push({
        id: `batch:${eventType}:${mostRecent.id}`,
        type: 'batch',
        title,
        body: actors.length > 1 ? actors.slice(1, 4).join(', ') : undefined,
        actorCount: grouped.length,
        isRead: grouped.every((r) => r.isRead),
        heldByQuietHours: grouped.some((r) =>
          this.isWithinQuietHours(
            r.createdAt,
            r.actor?.profile?.quietHoursStart || null,
            r.actor?.profile?.quietHoursEnd || null,
          ),
        ),
        createdAt: mostRecent.createdAt,
        entityType: mostRecent.entityType,
        entityId: mostRecent.entityId,
        eventType,
        href: hrefFor(mostRecent),
      });
    }

    // Sort newest first across urgent + batched items
    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return { items: items.slice(0, 30), unreadCount };
  }

  /** Default quiet hours 22:00 -> 08:00, honouring each member's custom prefs. */
  private isWithinQuietHours(
    date: Date,
    start: string | null,
    end: string | null,
  ): boolean {
    const startParts = (start || '22:00').split(':');
    const endParts = (end || '08:00').split(':');
    const startHour = parseInt(startParts[0], 10);
    const endHour = parseInt(endParts[0], 10);
    const hour = new Date(date).getHours();

    if (Number.isNaN(startHour) || Number.isNaN(endHour)) return false;
    if (startHour <= endHour) return hour >= startHour && hour < endHour;
    return hour >= startHour || hour < endHour; // overnight window
  }

  async markRead(userId: string, id?: string) {
    if (id && !id.startsWith('batch:')) {
      const row = await this.prisma.notification.findUnique({ where: { id } });
      if (!row || row.recipientId !== userId) {
        throw new NotFoundException('Notification not found.');
      }
      await this.prisma.notification.update({
        where: { id },
        data: { isRead: true },
      });
    } else {
      await this.prisma.notification.updateMany({
        where: { recipientId: userId, isRead: false },
        data: { isRead: true },
      });
    }

    return { message: 'Notifications marked as read' };
  }
}
