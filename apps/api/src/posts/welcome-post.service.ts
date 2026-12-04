import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ChallengeService } from '../challenge/challenge.service';

/** Bump the version to post a new welcome message (the old one stays as it is). */
const WELCOME_KEY = 'welcome-post:v1';
const RETRY_EVERY = 30 * 60 * 1000;

export const WELCOME_POST = `Welcome to Ease & Bloom, Bloomer!

We're so glad you're here. This is a space made just for women, where you can talk about your body, your feelings, your relationships and your everyday life without judgement. Nobody here is counting followers or keeping score. You can just come as you are.

So let's say hello properly. Pull up a chair in the comments and tell us:

• Your name (or what your friends call you)
• What state or city you're joining us from
• One fun fact about you

Before you go, say hi to the Bloomer who commented just before you. Every friendship here starts with one small hello.

When you're ready, have a look around and join a few topics that feel like you.`;

/**
 * The permanent welcome post, pinned to the top of the home feed and posted
 * by the mod, Sisi Eko. It is created once only, ever: if the team deletes
 * or unpins it later, it does not come back. If her account can't be found
 * yet, it tries again every 30 minutes (it never posts from anyone else).
 */
@Injectable()
export class WelcomePostService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WelcomePostService.name);
  private timer: NodeJS.Timeout | null = null;
  private done = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly challenge: ChallengeService,
  ) {}

  onModuleInit() {
    if (process.env.WELCOME_POST === 'off') return;
    setTimeout(() => void this.ensure(), 20_000);
    this.timer = setInterval(() => void this.ensure(), RETRY_EVERY);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async ensure() {
    if (this.done) return;
    try {
      const already = await this.prisma.challengeJobRun.findUnique({ where: { key: WELCOME_KEY } });
      if (already) return this.finish();

      const hostId = await this.challenge.hostUserId({ allowFounder: false });
      if (!hostId) {
        this.logger.warn('No team account called Sisi Eko yet; the welcome post will be tried again later.');
        return;
      }

      // Claim the job first, so two servers starting together can't both post it
      try {
        await this.prisma.challengeJobRun.create({ data: { key: WELCOME_KEY } });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return this.finish();
        throw err;
      }
      try {
        // Pins show newest first, so a day's challenge question (posted later) sits above it
        await this.prisma.post.create({
          data: {
            authorId: hostId,
            content: WELCOME_POST,
            status: 'published',
            isPinned: true,
            pinKind: 'welcome',
          },
        });
      } catch (err) {
        await this.prisma.challengeJobRun.deleteMany({ where: { key: WELCOME_KEY } }).catch(() => undefined);
        throw err;
      }
      this.logger.log('Pinned the welcome post from Sisi Eko.');
      this.finish();
    } catch (err: any) {
      this.logger.warn(`Welcome post failed, will try again: ${err?.message || err}`);
    }
  }

  private finish() {
    this.done = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
