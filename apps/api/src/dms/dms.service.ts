import {
  Injectable,
  Logger,
  OnModuleInit,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';
import { SafetyService } from '../safety/safety.service';
import { LinkSafetyService } from '../safety/link-safety.service';
import { SAFE_UPLOADED_URL, SAFE_INLINE_IMAGE } from '../common/safe-media-url';
import { MediaService } from '../media/media.service';

@Injectable()
export class DmsService implements OnModuleInit {
  private readonly logger = new Logger(DmsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly safety: SafetyService,
    private readonly links: LinkSafetyService,
    private readonly media: MediaService,
  ) {}

  /** Number of chats with a message from someone else that arrived after she last opened it. */
  async getUnreadChatCount(userId: string) {
    const rows = await this.prisma.$queryRaw<Array<{ n: number }>>`
      SELECT COUNT(DISTINCT m."conversationId")::int AS n
      FROM "Message" m
      JOIN "ConversationParticipant" p
        ON p."conversationId" = m."conversationId" AND p."userId" = ${userId}
      WHERE m."senderId" <> ${userId} AND m."createdAt" > p."lastReadAt"`;
    return { unreadChats: rows[0]?.n ?? 0 };
  }

  /**
   * Connect requests were replaced by follow requests. Any request still waiting
   * becomes a follow request, so it shows up in Requests with Accept / Not now.
   * Safe to run on every start.
   */
  async onModuleInit() {
    try {
      const waiting = await this.prisma.conversation.findMany({
        where: { status: 'pending', requestedById: { not: null } },
        select: { id: true, requestedById: true, participants: { select: { userId: true } } },
      });
      let moved = 0;
      for (const c of waiting) {
        const from = c.requestedById!;
        const to = c.participants.find((p) => p.userId !== from)?.userId;
        if (!to) continue;
        const key = { followerId_followingId: { followerId: from, followingId: to } };
        const follow = await this.prisma.follow.findUnique({ where: key });
        if (!follow) {
          await this.prisma.follow.create({ data: { followerId: from, followingId: to, status: 'pending' } });
          await this.prisma.notification.create({
            data: { recipientId: to, actorId: from, eventType: 'follow_request', entityType: 'user', entityId: from },
          });
          moved++;
        } else if (follow.status === 'accepted' && (await this.canMessage(from, to))) {
          await this.prisma.conversation.update({ where: { id: c.id }, data: { status: 'accepted' } });
        }
        await this.prisma.notification.deleteMany({
          where: { recipientId: to, actorId: from, eventType: 'connect_request' },
        });
      }
      if (moved) this.logger.log(`Turned ${moved} connect request(s) into follow requests.`);
    } catch (err) {
      this.logger.error('Could not move old connect requests', err as any);
    }
  }

  /** Both follow each other (she accepted), so they're connected. */
  private async isConnected(a: string, b: string) {
    const count = await this.prisma.follow.count({
      where: {
        status: 'accepted',
        OR: [
          { followerId: a, followingId: b },
          { followerId: b, followingId: a },
        ],
      },
    });
    return count === 2;
  }

  /** Connected sisters can message; an open inbox (EVERYONE) takes anyone; CLOSED takes no one new. */
  private async canMessage(senderId: string, recipientId: string) {
    if (await this.safety.isBlockedEitherWay(senderId, recipientId)) return false;
    const profile = await this.prisma.profile.findUnique({
      where: { userId: recipientId },
      select: { dmPrivacy: true },
    });
    const privacy = profile?.dmPrivacy || 'MUTUAL_FOLLOWS';
    if (privacy === 'CLOSED') return false;
    if (privacy === 'EVERYONE') return true;
    return this.isConnected(senderId, recipientId);
  }

  async getOrCreateConversation(userId: string, recipientId: string) {
    if (userId === recipientId) {
      throw new BadRequestException('You cannot start a conversation with yourself.');
    }

    const recipient = await this.prisma.user.findUnique({
      where: { id: recipientId },
      include: { profile: true },
    });

    if (!recipient) {
      throw new NotFoundException('Sister not found.');
    }

    if (await this.safety.isBlockedEitherWay(userId, recipientId)) {
      throw new ForbiddenException("You can't message this account.");
    }
    const isMutual = await this.isConnected(userId, recipientId);
    const allowed = await this.canMessage(userId, recipientId);
    const name = recipient.profile?.displayName || 'this sister';

    const include = {
      participants: { include: { user: { include: { profile: true } } } },
      messages: { take: 1, orderBy: { createdAt: 'desc' as const } },
    };

    const existing = await this.prisma.conversation.findFirst({
      where: {
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: recipientId } } },
        ],
      },
      include,
    });

    if (existing) {
      if (existing.status === 'accepted') {
        return this.formatConversation(existing, userId, isMutual);
      }
      if (!allowed) {
        throw new ForbiddenException(`Follow ${name} first. Once she accepts, you can message each other.`);
      }
      // They've connected since this chat was closed: open it again
      const reopened = await this.prisma.conversation.update({
        where: { id: existing.id },
        data: { status: 'accepted', declinedAt: null },
        include,
      });
      return this.formatConversation(reopened, userId, isMutual);
    }

    if (!allowed) {
      if (recipient.profile?.dmPrivacy === 'CLOSED') {
        throw new ForbiddenException("This sister's inbox is currently closed for rest and quiet.");
      }
      throw new ForbiddenException(`Follow ${name} first. Once she accepts, you can message each other.`);
    }

    const newConv = await this.prisma.conversation.create({
      data: {
        status: 'accepted',
        participants: {
          create: [{ userId }, { userId: recipientId }],
        },
      },
      include,
    });

    return this.formatConversation(newConv, userId, isMutual);
  }

  async getConversations(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        status: 'accepted',
        participants: {
          some: { userId },
        },
      },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        participants: {
          include: {
            user: {
              include: { profile: true },
            },
          },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    // Chats with people she blocked (or who blocked her) are hidden
    const blocked = new Set(await this.safety.blockedUserIds(userId));
    return Promise.all(
      conversations
        .filter((c) => !c.participants.some((p: any) => blocked.has(p.userId)))
        .map((c) => this.formatConversation(c, userId)),
    );
  }

  async getConversationForUser(conversationId: string, userId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        participants: {
          include: {
            user: {
              include: { profile: true },
            },
          },
        },
      },
    });

    if (
      !conversation ||
      !conversation.participants.some((p) => p.userId === userId)
    ) {
      return null;
    }
    return conversation;
  }

  async getConversationMessages(conversationId: string, userId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        participants: {
          include: {
            user: {
              include: { profile: true },
            },
          },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    const isParticipant = conversation.participants.some(
      (p) => p.userId === userId,
    );
    if (!isParticipant) {
      throw new ForbiddenException('You are not a participant in this conversation.');
    }

    // Mark as read
    await this.prisma.conversationParticipant.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
      data: {
        lastReadAt: new Date(),
      },
    });

    const otherPart = conversation.participants.find((p) => p.userId !== userId);
    const otherUser = otherPart?.user;

    let isMutual = false;
    if (otherUser) {
      isMutual = await this.isConnected(userId, otherUser.id);
    }

    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: {
          include: { profile: true },
        },
      },
    });

    return {
      conversationId: conversation.id,
      otherParticipant: otherUser
        ? {
            id: otherUser.id,
            username: otherUser.profile?.username || 'sister',
            displayName: otherUser.profile?.displayName || 'Sister',
            avatarUrl: otherUser.profile?.avatarUrl,
            isMutual,
          }
        : null,
      messages: messages.map((m) => this.formatMessage(m, userId)),
    };
  }

  async sendMessage(conversationId: string, senderId: string, dto: SendMessageDto) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        participants: true,
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    const isParticipant = conversation.participants.some(
      (p) => p.userId === senderId,
    );
    if (!isParticipant) {
      throw new ForbiddenException('You cannot send messages to this conversation.');
    }

    const otherId = conversation.participants.find((p) => p.userId !== senderId)?.userId;
    if (await this.safety.isBlockedEitherWay(senderId, otherId)) {
      throw new ForbiddenException("You can't message this account.");
    }

    const content = (dto.content || '').trim();
    const rawMediaUrl = dto.mediaUrl?.trim() || null;
    if (rawMediaUrl && !SAFE_UPLOADED_URL.test(rawMediaUrl) && !SAFE_INLINE_IMAGE.test(rawMediaUrl)) {
      throw new BadRequestException('That photo link is not allowed. Please attach the photo again.');
    }
    // A photo sent inline (cloud upload unavailable) is stored separately
    const mediaUrl = rawMediaUrl ? ((await this.media.externalize(rawMediaUrl)) as string) : null;
    if (!content && !mediaUrl) {
      throw new BadRequestException('Write a message or attach a photo first.');
    }
    if (content) {
      await this.links.assertSafe(content, senderId, 'message');
    }

    // Only open chats take new messages
    if (conversation.status !== 'accepted') {
      throw new ForbiddenException('Follow her first. Once she accepts, you can message each other.');
    }

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId,
          senderId,
          content,
          mediaUrl,
        },
        include: {
          sender: {
            include: { profile: true },
          },
        },
      }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: {
          lastMessageAt: new Date(),
        },
      }),
    ]);

    // Urgent notification: 1-on-1 DMs are the only immediate, unbatched ping
    const otherParticipant = conversation.participants.find((p) => p.userId !== senderId);
    if (otherParticipant) {
      await this.prisma.notification.create({
        data: {
          recipientId: otherParticipant.userId,
          actorId: senderId,
          eventType: 'new_message',
          entityType: 'direct_message',
          entityId: conversationId,
        },
      });
    }

    return this.formatMessage(message, senderId);
  }

  private async formatConversation(
    conv: any,
    currentUserId: string,
    knownMutual?: boolean,
  ) {
    const myPart = conv.participants.find((p: any) => p.userId === currentUserId);
    const otherPart = conv.participants.find((p: any) => p.userId !== currentUserId);
    const otherUser = otherPart?.user;

    let isMutual = knownMutual;
    if (isMutual === undefined && otherUser) {
      isMutual = await this.isConnected(currentUserId, otherUser.id);
    }

    const lastMessage = conv.messages && conv.messages.length > 0 ? conv.messages[0] : null;

    let unreadCount = 0;
    if (myPart?.lastReadAt) {
      unreadCount = await this.prisma.message.count({
        where: {
          conversationId: conv.id,
          senderId: { not: currentUserId },
          createdAt: { gt: myPart.lastReadAt },
        },
      });
    }

    return {
      id: conv.id,
      lastMessageAt: conv.lastMessageAt,
      // Message-request fields (Instagram-style flow)
      status: conv.status || 'accepted',
      requestedById: conv.requestedById || null,
      isPending:
        (conv.status || 'accepted') === 'pending' && conv.requestedById !== currentUserId,
      isWaitingForAccept:
        (conv.status || 'accepted') === 'pending' && conv.requestedById === currentUserId,
      unreadCount,
      otherParticipant: otherUser
        ? {
            id: otherUser.id,
            username: otherUser.profile?.username || 'sister',
            displayName: otherUser.profile?.displayName || 'Sister',
            avatarUrl: otherUser.profile?.avatarUrl,
            isMutual: !!isMutual,
          }
        : null,
      lastMessage: lastMessage
        ? {
            id: lastMessage.id,
            content: lastMessage.content,
            mediaUrl: lastMessage.mediaUrl,
            senderId: lastMessage.senderId,
            isMine: lastMessage.senderId === currentUserId,
            createdAt: lastMessage.createdAt,
          }
        : null,
    };
  }

  private formatMessage(m: any, currentUserId: string) {
    return {
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      content: m.content,
      mediaUrl: m.mediaUrl,
      isMine: m.senderId === currentUserId,
      sender: {
        id: m.sender?.id,
        username: m.sender?.profile?.username || 'sister',
        displayName: m.sender?.profile?.displayName || 'Sister',
        avatarUrl: m.sender?.profile?.avatarUrl,
      },
      createdAt: m.createdAt,
    };
  }
}
