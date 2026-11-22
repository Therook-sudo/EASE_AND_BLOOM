'use client';

import { io, Socket } from 'socket.io-client';

/**
 * Realtime DM client (Socket.IO -> NestJS DmsGateway, namespace /dms).
 *
 * Protocol:
 *   emit 'dms/join'   { conversationId }
 *   emit 'dms/send'   { conversationId, content, mediaUrl? }   -> ack { ok, message }
 *   on   'dms/new'    { conversationId, message }
 *   on   'dms/typing' { conversationId, userId }
 */
const getSocketOrigin = () => {
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:4000';
};

export interface RealtimeMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  mediaUrl?: string | null;
  isMine: boolean;
  createdAt: string;
}

class RealtimeDmClient {
  private socket: Socket | null = null;
  private connected = false;

  connect(token: string | null | undefined): void {
    if (!token || typeof window === 'undefined') return;
    if (this.socket?.connected) return;

    this.socket = io(`${getSocketOrigin().replace(/\/+$/, '')}/dms`, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionAttempts: 12,
    });

    this.socket.on('connect', () => {
      this.connected = true;
    });
    this.socket.on('disconnect', () => {
      this.connected = false;
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
    }
  }

  isReady(): boolean {
    return Boolean(this.socket?.connected);
  }

  /** Ask the server room to re-sync after a reconnect (a fresh conversation list call). */
  join(conversationId: string): void {
    this.socket?.emit('dms/join', { conversationId });
  }

  emitTyping(conversationId: string): void {
    this.socket?.emit('dms/typing', { conversationId });
  }

  /** Send through the socket; resolves the persisted message or null when unavailable. */
  send(
    conversationId: string,
    content: string,
    mediaUrl?: string | null,
  ): Promise<RealtimeMessage | null> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        resolve(null);
        return;
      }
      this.socket
        .timeout(10000)
        .emit('dms/send', { conversationId, content, mediaUrl }, (err: unknown, ack: any) => {
          // The server said no (e.g. blocked, or an unsafe link): show why, don't retry
          if (!err && ack && ack.ok === false && ack.error && ack.error !== 'invalid_payload') {
            reject(new Error(ack.error));
            return;
          }
          // Connection trouble: the caller falls back to a normal request
          if (err || !ack?.ok) {
            resolve(null);
            return;
          }
          resolve(ack.message);
        });
    });
  }

  onNewMessage(cb: (payload: { conversationId: string; message: RealtimeMessage }) => void): void {
    this.socket?.on('dms/new', cb);
  }

  offNewMessage(cb: (...args: any[]) => void): void {
    this.socket?.off('dms/new', cb);
  }
}

export const realtimeDm = new RealtimeDmClient();
