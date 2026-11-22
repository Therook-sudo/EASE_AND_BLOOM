import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/** The fields of a notification row, as written by the code that created it. */
export interface CreatedNotification {
  recipientId: string;
  actorId?: string | null;
  eventType: string;
  entityType: string;
  entityId: string;
}

type NotificationListener = (notification: CreatedNotification) => void;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly notificationListeners = new Set<NotificationListener>();

  constructor() {
    super();
    // Notifications are created in many places (DMs, replies, follows, crisis
    // outreach...). Watching them here lets push delivery cover all of them.
    this.$use(async (params, next) => {
      const result = await next(params);
      if (
        params.model === 'Notification' &&
        (params.action === 'create' || params.action === 'createMany') &&
        this.notificationListeners.size > 0
      ) {
        const data = params.args?.data;
        const rows: CreatedNotification[] = Array.isArray(data) ? data : data ? [data] : [];
        for (const row of rows) {
          if (!row?.recipientId) continue;
          for (const listener of this.notificationListeners) {
            try {
              listener(row);
            } catch (err: any) {
              this.logger.warn(`Notification listener failed: ${err?.message || err}`);
            }
          }
        }
      }
      return result;
    });
  }

  /** Be told about every new notification row. Returns a function that stops listening. */
  onNotificationCreated(listener: NotificationListener) {
    this.notificationListeners.add(listener);
    return () => this.notificationListeners.delete(listener);
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
