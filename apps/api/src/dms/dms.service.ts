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

    // 1. Respect the recipient's DM privacy:
    //    CLOSED stays closed, MUTUAL_FOLLOWS/EVERYONE flow through the request
    //    gate decided below (eventually resolved automatically when appropriate).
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

    // 3. Decide the request flow:
    //    - OPEN inbox (EVERYONE): conversation starts live immediately.
    //    - MUTUAL_FOLLOWS + already mutual: starts live immediately.
    //    - MUTUAL_FOLLOWS without a mutual: starts as a pending request the
    //      recipient must accept before she can read/reply (Instagram style).
    const startsAccepted = privacy === 'EVERYONE' || isMutual;

    // 4. Create fresh conversation
    const newConv = await this.prisma.conversation.create({
      data: {
        status: startsAccepted ? 'accepted' : 'pending',
        requestedById: startsAccepted ? null : userId,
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

    // Let her know a sister wants to connect (accepting unlocks messaging)
    if (!startsAccepted) {
      await this.prisma.notification.create({
        data: {
          recipientId,
          actorId: userId,
          eventType: 'connect_request',
          entityType: 'direct_message',
          entityId: newConv.id,
        },
      });
    }

    return this.formatConversation(newConv, userId, isMutual);
  }

  async getConversations(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        status: { not: 'declined' },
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

  /**
   * Incoming message requests: conversations where I am the recipient and
   * have not accepted yet (requestedBy someone else, IG-style).
   */
  async getMessageRequests(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        status: 'pending',
        requestedById: { not: userId },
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

  /** Recipient accepts the DM request — the conversation becomes live. */
  async acceptMessageRequest(conversationId: string, userId: string) {
    const conversation = await this.getConversationForUser(conversationId, userId);
    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }
    if (conversation.requestedById === userId) {
      throw new BadRequestException('You cannot accept your own request.');
    }
    if (conversation.status === 'pending') {
      await this.prisma.conversation.update({
        where: { id: conversationId },
        data: { status: 'accepted' },
      });
      // Tell the sister who asked that she can message now
      if (conversation.requestedById) {
        await this.prisma.notification.create({
          data: {
            recipientId: conversation.requestedById,
            actorId: userId,
            eventType: 'connect_accepted',
            entityType: 'direct_message',
            entityId: conversationId,
          },
        });
      }
    }
    return { message: 'Request accepted — you can chat now 🌸', conversationId };
  }

  /** Recipient declines the request — hidden from both sides permanently. */
  async declineMessageRequest(conversationId: string, userId: string) {
    const conversation = await this.getConversationForUser(conversationId, userId);
    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }
    if (conversation.requestedById === userId) {
      throw new BadRequestException('You cannot decline your own request.');
    }
    if (conversation.status !== 'declined') {
      await this.prisma.conversation.update({
        where: { id: conversationId },
        data: { status: 'declined', declinedAt: new Date() },
      });
    }
    return { message: 'Request declined.', conversationId };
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

    // Request-flow gate: while pending, only the requester may keep talking;
    // the recipient must accept the request before she can reply.
    if (conversation.status === 'declined') {
      throw new ForbiddenException('This conversation was declined and is closed.');
    }
    if (
      conversation.status === 'pending' &&
      conversation.requestedById !== senderId
    ) {
      throw new ForbiddenException(
        'Accept the message request before you can continue this conversation.',
      );
    }

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: {
          conversationId,
          senderId,
          content: dto.content,
          // Text-only messaging: voice notes and other attachments were removed
          mediaUrl: null,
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
