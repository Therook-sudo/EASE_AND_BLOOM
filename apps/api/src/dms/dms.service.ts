import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';

@Injectable()
export class DmsService {
  constructor(private readonly prisma: PrismaService) {}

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

    // 1. Enforce Mutual-Follow Privacy Gate
    const privacy = recipient.profile?.dmPrivacy || 'MUTUAL_FOLLOWS';
    if (privacy === 'CLOSED') {
      throw new ForbiddenException(
        "This sister's inbox is currently closed for rest and quiet.",
      );
    }

    const [userFollowsRecipient, recipientFollowsUser] = await Promise.all([
      this.prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: userId,
            followingId: recipientId,
          },
        },
      }),
      this.prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: recipientId,
            followingId: userId,
          },
        },
      }),
    ]);

    const isMutual = !!userFollowsRecipient && !!recipientFollowsUser;

    if (privacy === 'MUTUAL_FOLLOWS' && !isMutual) {
      throw new ForbiddenException(
        'This sister only accepts messages from mutual connections. Follow each other to connect privately.',
      );
    }

    // 2. Check if a conversation between these two already exists
    const existing = await this.prisma.conversation.findFirst({
      where: {
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: recipientId } } },
        ],
      },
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

    if (existing) {
      return this.formatConversation(existing, userId, isMutual);
    }

    // 3. Create fresh conversation
    const newConv = await this.prisma.conversation.create({
      data: {
        participants: {
          create: [{ userId }, { userId: recipientId }],
        },
      },
      include: {
        participants: {
          include: {
            user: {
              include: { profile: true },
            },
          },
        },
        messages: true,
      },
    });

    return this.formatConversation(newConv, userId, isMutual);
  }

  async getConversations(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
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

    return Promise.all(
      conversations.map((c) => this.formatConversation(c, userId)),
    );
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
      const [f1, f2] = await Promise.all([
        this.prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: userId,
              followingId: otherUser.id,
            },
          },
        }),
        this.prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: otherUser.id,
              followingId: userId,
            },
          },
        }),
      ]);
      isMutual = !!f1 && !!f2;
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

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId,
          senderId,
          content: dto.content,
          mediaUrl: dto.mediaUrl || null,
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
      const [f1, f2] = await Promise.all([
        this.prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: currentUserId,
              followingId: otherUser.id,
            },
          },
        }),
        this.prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: otherUser.id,
              followingId: currentUserId,
            },
          },
        }),
      ]);
      isMutual = !!f1 && !!f2;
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
