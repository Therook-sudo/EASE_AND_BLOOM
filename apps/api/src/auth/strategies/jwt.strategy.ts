import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { lagosDay } from '../../common/activity-day';

/** Write "last seen" at most this often per member. */
const SEEN_WRITE_INTERVAL_MS = 5 * 60 * 1000;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);
  /** Last time this process recorded each member, so parallel requests write once. */
  private readonly lastRecorded = new Map<string, number>();

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') || 'ease-and-bloom-super-secret-key-2026',
    });
  }

  async validate(payload: { sub: string; email: string; iat?: number }) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { profile: true },
    });

    if (!user || user.isSuspended) {
      throw new UnauthorizedException('Account not found or access has been suspended.');
    }

    // Sign-ins made before the password last changed no longer work
    if (user.passwordChangedAt && payload.iat && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
      throw new UnauthorizedException('Your password was changed. Please sign in again.');
    }

    this.recordSeen(user.id, user.lastSeenAt);

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      quizVerified: user.quizVerified,
      profile: user.profile,
    };
  }

  /**
   * Note that she used the app: refresh lastSeenAt (every few minutes at most)
   * and mark today as an active day. Runs in the background and never blocks
   * or fails the request.
   */
  private recordSeen(userId: string, lastSeenAt: Date | null) {
    const now = new Date();
    const today = lagosDay(now);
    const newDay = !lastSeenAt || lagosDay(lastSeenAt) !== today;
    const recently = Math.max(this.lastRecorded.get(userId) || 0, lastSeenAt?.getTime() || 0);
    if (!newDay && now.getTime() - recently < SEEN_WRITE_INTERVAL_MS) return;
    this.lastRecorded.set(userId, now.getTime());

    // Raw update so User.updatedAt keeps meaning "account details changed"
    const writes: Promise<unknown>[] = [
      this.prisma.$executeRaw`UPDATE "User" SET "lastSeenAt" = ${now} WHERE "id" = ${userId}`,
    ];
    if (newDay) {
      writes.push(
        this.prisma.userActiveDay.createMany({ data: [{ userId, day: today }], skipDuplicates: true }),
      );
    }
    Promise.all(writes).catch((err) => {
      this.lastRecorded.delete(userId);
      this.logger.warn(`Could not record activity for ${userId}: ${err?.message || err}`);
    });
  }
}
