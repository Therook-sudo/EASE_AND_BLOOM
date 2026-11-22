import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

/** Accounts the demo seed script creates. */
const SEED_EMAILS = ['ndidi@easeandbloom.org', 'amina@easeandbloom.org', 'sarah@easeandbloom.org'];
/** The password older versions of the seed script gave them (it is in the code history). */
const PUBLISHED_SEED_PASSWORD = 'Sanctuary2026!';

/**
 * In production, a seeded demo account that still has the published password
 * is a back door (one of them is a founder account). On startup, give any such
 * account a random password and sign it out everywhere. Its owner can get back
 * in with "Forgot password".
 */
@Injectable()
export class SeedAccountGuard implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedAccountGuard.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    if (process.env.NODE_ENV !== 'production') return;
    try {
      const accounts = await this.prisma.user.findMany({
        where: { email: { in: SEED_EMAILS } },
        select: { id: true, email: true, passwordHash: true },
      });
      for (const account of accounts) {
        if (!(await bcrypt.compare(PUBLISHED_SEED_PASSWORD, account.passwordHash))) continue;
        await this.prisma.user.update({
          where: { id: account.id },
          data: {
            passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 10),
            // Signs out every existing session for this account
            passwordChangedAt: new Date(),
          },
        });
        this.logger.warn(
          `Locked seeded account ${account.email}: it still had the published demo password. Use "Forgot password" to set a new one.`,
        );
      }
    } catch (err: any) {
      // Never block startup over this check
      this.logger.error(`Seed account check failed: ${err?.message || err}`);
    }
  }
}
