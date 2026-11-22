import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { DmsService } from './dms.service';

const allowedOrigins = [
  'https://easeandbloom.org',
  'https://www.easeandbloom.org',
  'https://app.easeandbloom.org',
  'http://localhost:3000',
  'http://localhost:4000',
];

/**
 * Realtime DM Gateway (Socket.IO)
 *
 * Namespace: /dms — JWT is passed in the handshake (`auth.token` or query).
 * Every member joins her own personal room `dm:user:<userId>` on connect, so
 * messages reach her on every device, even in conversations created after the
 * socket connected. The client no longer relies on polling to receive DMs.
 *
 * Client protocol (JSON):
 *   -> `dms/send`    { conversationId, content, mediaUrl? }
 *   -> `dms/typing`  { conversationId }
 *   <- `dms/new`     { conversationId, message }
 *   <- `dms/typing`  { conversationId, userId }
 */
@WebSocketGateway({
  namespace: '/dms',
  cors: {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.easeandbloom.org')) {
        return cb(null, true);
      }
      return cb(null, false);
    },
    credentials: true,
  },
})
export class DmsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  private readonly logger = new Logger(DmsGateway.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dmsService: DmsService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private roomForUser(userId: string) {
    return `dm:user:${userId}`;
  }

  private extractUserId(socket: Socket): string | null {
    const token: string =
      socket.handshake?.auth?.token || (socket.handshake?.query?.token as string) || '';
    if (!token) return null;
    try {
      const payload = this.jwtService.verify(token, {
        secret:
          this.configService.get<string>('JWT_SECRET') ||
          'ease-and-bloom-super-secret-key-2026',
      });
      return payload?.sub || null;
    } catch {
      return null;
    }
  }

  async handleConnection(socket: Socket) {
    try {
      const userId = this.extractUserId(socket);
      if (!userId) {
        this.logger.warn(`[DMS WS] rejected unauthenticated socket ${socket.id}`);
        socket.disconnect(true);
        return;
      }

      socket.data.userId = userId;
      socket.join(this.roomForUser(userId));

      this.logger.log(`[DMS WS] user ${userId} connected`);
    } catch (err) {
      this.logger.error(`[DMS WS] connection error: ${err}`);
      socket.disconnect(true);
    }
  }

  handleDisconnect(socket: Socket) {
    this.logger.log(`[DMS WS] socket ${socket.id} disconnected`);
  }

  @SubscribeMessage('dms/typing')
  handleTyping(@ConnectedSocket() socket: Socket, @MessageBody() payload: any) {
    const userId: string | undefined = socket.data?.userId;
    const conversationId: string | undefined = payload?.conversationId;
    if (!userId || !conversationId) return;
    // Typing goes to the other participant's rooms, not back to the typer
    void this.emitToOtherParticipants(conversationId, userId, 'dms/typing', {
      conversationId,
      userId,
    });
  }

  /** Resolve participants each time (cheap single query) and emit to their rooms. */
  private async emitToOtherParticipants(
    conversationId: string,
    excludeUserId: string,
    event: string,
    payload: any,
  ) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { participants: { select: { userId: true } } },
    });
    if (!conversation) return;
    for (const participant of conversation.participants) {
      if (participant.userId === excludeUserId) continue;
      this.server.to(this.roomForUser(participant.userId)).emit(event, payload);
    }
  }

  @SubscribeMessage('dms/send')
  async handleSendMessage(@ConnectedSocket() socket: Socket, @MessageBody() payload: any) {
    const userId: string | undefined = socket.data?.userId;
    const conversationId: string | undefined = payload?.conversationId;
    const content: string | undefined = payload?.content;
    const mediaUrl: string | undefined = payload?.mediaUrl;
    // A photo on its own is a valid message; text is optional then.
    if (!userId || !conversationId || (!content?.trim() && !mediaUrl)) {
      return { ok: false, error: 'invalid_payload' };
    }

    try {
      // sendMessage validates participation and persists + notifies
      const message: any = await this.dmsService.sendMessage(conversationId, userId, {
        content: content?.trim().slice(0, 4000) || '',
        mediaUrl,
      });

      // Deliver to every participant's own room — including the sender's *other* devices.
      const conversation = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { participants: { select: { userId: true } } },
      });
      if (conversation) {
        for (const participant of conversation.participants) {
          if (participant.userId === userId) {
            // other devices of the same sender (skip the originating socket)
            socket.to(this.roomForUser(participant.userId)).emit('dms/new', {
              conversationId,
              message,
            });
          } else {
            this.server.to(this.roomForUser(participant.userId)).emit('dms/new', {
              conversationId,
              message,
            });
          }
        }
      }

      return { ok: true, message };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'send_failed' };
    }
  }
}
