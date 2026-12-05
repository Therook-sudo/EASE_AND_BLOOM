import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CHALLENGE,
  ChallengePart,
  MIN_COMMENT_CHARS,
  MIN_IMAGE_POST_CHARS,
  MIN_POST_CHARS,
  TASKS,
  TEAM_ROLES,
  TOTAL_DAYS,
  dayAt,
  dayWindow,
  invitePointsFor,
  lagosClock,
  looksLikeRealWriting,
  looksLikeShortAnswer,
  partOpensAt,
  partIsOpen,
  partsOf,
  phaseAt,
  pinnedQuestionFor,
  taskFor,
} from './challenge-config';

const MENTION_PATTERN = /(?:^|[^\w@])@([a-zA-Z0-9_]{2,30})\b/g;
const AUDIO_URL = /(\.(webm|mp3|m4a|ogg|wav|aac)(\?|$))|audio/i;
const TICK_EVERY = 60 * 1000;
const POST_GETS_REPLIES_DAY = 19;

const isUniqueClash = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

/**
 * The 25-Day December Challenge.
 *
 * Points are only ever given here, by checking what is actually saved in the
 * database for that day (never what the app says happened). So it is safe to
 * run any number of times: each member gets at most one task entry per day,
 * and if the post or reply that completed a task is deleted the same day, the
 * next check removes it again.
 */
/**
 * Posts and comments started from the challenge page for this day. Ones made
 * before this was recorded (challengeDay empty) keep the old rule.
 */
function fromChallenge(day: number, part = 0) {
  // A part of a three-part day: only what was started from that part's own button
  if (part > 0) return { challengeDay: day, challengePart: part };
  return { OR: [{ challengeDay: day }, { challengeDay: null }] };
}

const partKey = (day: number | null, part: number) => `${day}:${part}`;

@Injectable()
export class ChallengeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ChallengeService.name);
  private timer: NodeJS.Timeout | null = null;
  private ticking = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    if (process.env.CHALLENGE_SCHEDULER === 'off') return;
    setTimeout(() => void this.tick(), 15_000);
    this.timer = setInterval(() => void this.tick(), TICK_EVERY);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ---------------------------------------------------------------------------
  // Awarding points
  // ---------------------------------------------------------------------------

  /**
   * Call after anything she does that could complete a task (post, reply,
   * profile change, deleting a post...). Never throws and never slows the
   * action down.
   */
  onActivity(...userIds: Array<string | null | undefined>) {
    if (phaseAt() !== 'live') return;
    for (const userId of new Set(userIds.filter(Boolean) as string[])) {
      this.evaluateChallenge(userId).catch((err) =>
        this.logger.warn(`Challenge check failed: ${err?.message || err}`),
      );
    }
  }

  /** Re-check today's task (and the Day 19 replies task) for one member. */
  async evaluateChallenge(userId: string) {
    const day = dayAt();
    if (!day) return;
    const joined = await this.prisma.challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId: CHALLENGE.id, userId } },
      select: { userId: true },
    });
    if (!joined) return;

    await this.syncDay(userId, day, true);
    // Day 19's replies can arrive any time before the challenge ends
    if (day > POST_GETS_REPLIES_DAY) await this.syncDay(userId, POST_GETS_REPLIES_DAY, false);
  }

  /** Each part of the day is checked and awarded on its own (one-task days have one part). */
  private async syncDay(userId: string, day: number, mayRemove: boolean) {
    const task = taskFor(day);
    if (!task || task.check === 'invite_day') return;

    for (const part of partsOf(task)) {
      const done = await this.isDone(userId, day, part);
      const existing = await this.prisma.challengePoint.findUnique({
        where: { challengeId_userId_day_part: { challengeId: CHALLENGE.id, userId, day, part: part.part } },
      });

      if (done && !existing) {
        if (phaseAt() !== 'live') return;
        try {
          await this.prisma.challengePoint.create({
            data: { challengeId: CHALLENGE.id, userId, amount: part.points, source: 'task', day, part: part.part },
          });
        } catch (err) {
          if (!isUniqueClash(err)) throw err; // already awarded by a parallel check
        }
      } else if (!done && existing && mayRemove) {
        await this.prisma.challengePoint.deleteMany({ where: { id: existing.id } });
      }
    }
  }

  private async isDone(userId: string, day: number, task: ChallengePart): Promise<boolean> {
    const { start, end } = dayWindow(day);
    // Only what she did after the part opened (noon for Part 2, 6pm for Part 3)
    const inDay = { gte: partOpensAt(day, task), lt: end };
    const source = fromChallenge(day, task.part);

    switch (task.check) {
      case 'profile_complete': {
        const p = await this.prisma.profile.findUnique({
          where: { userId },
          select: { avatarUrl: true, bio: true },
        });
        return Boolean(p?.avatarUrl && p.bio && p.bio.trim().length > 0);
      }

      case 'post_created':
      case 'community_post':
      case 'post_with_image':
      case 'post_with_mentions': {
        // Only posts started from the challenge page count ("Write my post", "Find a community")
        const posts = await this.prisma.post.findMany({
          where: { authorId: userId, status: 'published', createdAt: inDay, ...source },
          select: { content: true, communityId: true, mediaUrls: true, isAnonymous: true },
        });
        if (task.check === 'post_created') {
          return posts.some((p) =>
            task.short ? looksLikeShortAnswer(p.content) : looksLikeRealWriting(p.content, MIN_POST_CHARS),
          );
        }
        if (task.check === 'post_with_image') {
          return posts.some(
            (p) =>
              p.mediaUrls.some((u) => !AUDIO_URL.test(u)) &&
              looksLikeRealWriting(p.content, MIN_IMAGE_POST_CHARS),
          );
        }
        if (task.check === 'community_post') {
          const candidates = posts.filter(
            (p) => p.communityId && looksLikeRealWriting(p.content, MIN_POST_CHARS),
          );
          if (candidates.length === 0) return false;
          const joinedHere = await this.prisma.communityMembership.count({
            where: { userId, communityId: { in: candidates.map((p) => p.communityId!) } },
          });
          return joinedHere > 0;
        }
        // post_with_mentions: tags real members (not herself, not the team).
        // Anonymous posts don't count: tagging someone anonymously never reaches her.
        for (const p of posts) {
          if (p.isAnonymous || !looksLikeRealWriting(p.content, MIN_POST_CHARS)) continue;
          if ((await this.countValidMentions(userId, p.content)) >= (task.count || 1)) return true;
        }
        return false;
      }

      case 'comments_on_posts':
      case 'comments_on_strangers': {
        const comments = await this.prisma.comment.findMany({
          where: {
            authorId: userId,
            status: 'visible',
            createdAt: inDay,
            ...source,
            post: { authorId: { not: userId }, status: 'published' },
          },
          select: { postId: true, content: true, post: { select: { authorId: true } } },
        });
        let valid = comments.filter((c) => looksLikeRealWriting(c.content, MIN_COMMENT_CHARS));
        if (task.check === 'comments_on_strangers') {
          // "Women you don't know yet": she didn't follow them before today
          const known = await this.prisma.follow.findMany({
            where: {
              followerId: userId,
              followingId: { in: [...new Set(valid.map((c) => c.post.authorId))] },
              createdAt: { lt: start },
            },
            select: { followingId: true },
          });
          const knownIds = new Set(known.map((f) => f.followingId));
          valid = valid.filter((c) => !knownIds.has(c.post.authorId));
        }
        return new Set(valid.map((c) => c.postId)).size >= (task.count || 1);
      }

      case 'explore_comments': {
        const comments = await this.prisma.trendComment.findMany({
          where: { authorId: userId, status: 'visible', createdAt: inDay, ...source },
          select: { trendId: true, content: true },
        });
        const valid = comments.filter((c) => looksLikeRealWriting(c.content, MIN_COMMENT_CHARS));
        return new Set(valid.map((c) => c.trendId)).size >= (task.count || 1);
      }

      case 'like_and_comment': {
        // Posts by others that she liked today AND commented on from the challenge button
        const comments = await this.prisma.comment.findMany({
          where: {
            authorId: userId,
            status: 'visible',
            createdAt: inDay,
            ...source,
            post: { authorId: { not: userId }, status: 'published' },
          },
          select: { postId: true, content: true },
        });
        const commented = [
          ...new Set(comments.filter((c) => looksLikeRealWriting(c.content, MIN_COMMENT_CHARS)).map((c) => c.postId)),
        ];
        if (commented.length < (task.count || 1)) return false;
        const liked = await this.prisma.reaction.count({
          where: { userId, reactionType: 'like', postId: { in: commented }, createdAt: inDay },
        });
        return liked >= (task.count || 1);
      }

      case 'pinned_reply': {
        const pin = await this.prisma.challengePin.findUnique({
          where: { challengeId_day: { challengeId: CHALLENGE.id, day } },
        });
        if (!pin) return false;
        const replies = await this.prisma.comment.findMany({
          where: { postId: pin.postId, authorId: userId, status: 'visible', createdAt: inDay, ...source },
          select: { content: true },
        });
        return replies.some((r) => looksLikeRealWriting(r.content, MIN_COMMENT_CHARS));
      }

      case 'post_gets_replies': {
        const posts = await this.prisma.post.findMany({
          where: { authorId: userId, status: 'published', createdAt: inDay, ...source },
          select: { id: true, content: true },
        });
        for (const p of posts) {
          if (!looksLikeRealWriting(p.content, MIN_POST_CHARS)) continue;
          // 5 different real members (not her, not suspended, past the welcome quiz)
          const repliers = await this.prisma.comment.findMany({
            where: {
              postId: p.id,
              status: 'visible',
              authorId: { not: userId },
              createdAt: { lte: CHALLENGE.endsAt },
              author: { isSuspended: false, quizVerified: true },
            },
            distinct: ['authorId'],
            select: { authorId: true },
          });
          if (repliers.length >= (task.count || 5)) return true;
        }
        return false;
      }

      default:
        return false;
    }
  }

  private async countValidMentions(userId: string, content: string) {
    const names = new Set<string>();
    for (const m of content.matchAll(MENTION_PATTERN)) names.add(m[1].toLowerCase());
    if (names.size === 0) return 0;
    const users = await this.prisma.user.findMany({
      where: {
        id: { not: userId },
        isSuspended: false,
        role: { notIn: TEAM_ROLES as any },
        profile: { is: { username: { in: [...names], mode: 'insensitive' } } },
      },
      select: { id: true },
    });
    return users.length;
  }

  // ---------------------------------------------------------------------------
  // Her challenge page
  // ---------------------------------------------------------------------------

  async join(userId: string) {
    if (phaseAt() === 'closed') throw new BadRequestException('The challenge is closed.');
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { isSuspended: true } });
    if (!user || user.isSuspended) throw new ForbiddenException("You can't join the challenge.");
    await this.prisma.challengeParticipant.upsert({
      where: { challengeId_userId: { challengeId: CHALLENGE.id, userId } },
      update: {},
      create: { challengeId: CHALLENGE.id, userId },
    });
    await this.evaluateChallenge(userId);
    return this.getMyChallenge(userId);
  }

  async getMyChallenge(userId: string) {
    const now = new Date();
    const phase = phaseAt(now);
    const today = dayAt(now);

    const participant = await this.prisma.challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId: CHALLENGE.id, userId } },
    });
    // Checking on page load too, in case anything was missed (e.g. Day 1 profile)
    if (participant && phase === 'live') {
      await this.evaluateChallenge(userId).catch(() => undefined);
    }

    const points = participant
      ? await this.prisma.challengePoint.findMany({
          where: { challengeId: CHALLENGE.id, userId },
          orderBy: { createdAt: 'asc' },
        })
      : [];
    const taskPoints = points.filter((p) => p.source === 'task');
    const invitePoints = points.filter((p) => p.source === 'invite');
    const doneParts = new Set(taskPoints.map((p) => partKey(p.day, p.part)));
    const partsFor = (day: number) =>
      partsOf(taskFor(day)!).map((p) => ({ ...p, done: doneParts.has(partKey(day, p.part)) }));
    // A day is done when every part is; a three-part day with some parts done is "partial"
    const doneDays = new Set(TASKS.filter((t) => partsFor(t.day).every((p) => p.done)).map((t) => t.day));
    const partialDays = new Set(taskPoints.map((p) => p.day).filter((d) => d !== null && !doneDays.has(d)));
    const inviteDays = new Set(
      invitePoints.map((p) => {
        const d = Math.floor((p.createdAt.getTime() - CHALLENGE.startsAt.getTime()) / 86_400_000) + 1;
        return d;
      }),
    );

    const tracker = TASKS.map((t) => {
      let state: 'done' | 'partial' | 'missed' | 'today' | 'upcoming' | 'invite';
      const isPast = phase === 'closed' || (today !== null && t.day < today);
      if (doneDays.has(t.day)) state = 'done';
      else if (partialDays.has(t.day) && today !== t.day) state = 'partial';
      else if (t.check === 'invite_day') {
        state = inviteDays.has(t.day) ? 'done' : today === t.day ? 'today' : isPast ? 'invite' : 'upcoming';
      } else if (today === t.day) state = 'today';
      else if (isPast) state = 'missed';
      else state = 'upcoming';
      // Upcoming tasks stay a surprise: only the day number is sent
      const revealed = state !== 'upcoming';
      return {
        day: t.day,
        state,
        title: revealed ? t.title : null,
        points: revealed ? t.points : null,
        parts:
          revealed && t.parts
            ? partsFor(t.day).map((p) => ({ part: p.part, title: p.title, points: p.points, done: p.done }))
            : null,
      };
    });

    let todayTask: any = null;
    if (today) {
      const t = taskFor(today)!;
      const pin =
        pinnedQuestionFor(t)
          ? await this.prisma.challengePin.findUnique({
              where: { challengeId_day: { challengeId: CHALLENGE.id, day: t.day } },
            })
          : null;
      todayTask = {
        day: t.day,
        title: t.title,
        points: t.points,
        check: t.check,
        isInviteDay: t.check === 'invite_day',
        needsPost: Boolean(t.needsPost),
        done: doneDays.has(t.day),
        pinnedPostId: pin?.postId || null,
        // Three-part days: each part with its own button, points and tick
        parts: t.parts
          ? partsFor(t.day).map((p) => ({
              part: p.part,
              title: p.title,
              points: p.points,
              check: p.check,
              needsPost: Boolean(p.needsPost),
              button: p.button || null,
              done: p.done,
              // Part 2 opens at noon and Part 3 at 6pm
              open: partIsOpen(t.day, p, now),
              opensAt: partOpensAt(t.day, p),
            }))
          : null,
      };
    }

    // Day 19's post keeps collecting replies after the day itself
    let day19: { replies: number; needed: number } | null = null;
    if (participant && today && today >= POST_GETS_REPLIES_DAY && !doneParts.has(partKey(POST_GETS_REPLIES_DAY, 0))) {
      day19 = { replies: await this.bestReplyCount(userId), needed: 5 };
    }

    const invitedIds = invitePoints.map((p) => p.invitedUserId!).filter(Boolean);
    const friends = invitedIds.length
      ? await this.prisma.profile.findMany({
          where: { userId: { in: invitedIds } },
          select: { userId: true, username: true, displayName: true, avatarUrl: true },
        })
      : [];
    const friendMap = new Map(friends.map((f) => [f.userId, f]));

    const sum = (rows: typeof points) => rows.reduce((s, r) => s + r.amount, 0);

    return {
      challenge: {
        id: CHALLENGE.id,
        name: CHALLENGE.name,
        startsAt: CHALLENGE.startsAt,
        endsAt: CHALLENGE.endsAt,
        winnersRevealed: CHALLENGE.winnersRevealed,
        totalDays: TOTAL_DAYS,
        invitePoints: CHALLENGE.invitePoints,
        inviteFullPointsFor: CHALLENGE.inviteFullPointsFor,
        inviteExtraPoints: CHALLENGE.inviteExtraPoints,
      },
      now,
      phase,
      joined: Boolean(participant),
      today: todayTask,
      day19,
      totals: { total: sum(points), tasks: sum(taskPoints), invites: sum(invitePoints) },
      tracker,
      invites: invitePoints.map((p) => ({
        userId: p.invitedUserId,
        username: friendMap.get(p.invitedUserId!)?.username || null,
        displayName: friendMap.get(p.invitedUserId!)?.displayName || 'A Bloomer',
        avatarUrl: friendMap.get(p.invitedUserId!)?.avatarUrl || null,
        points: p.amount,
        addedAt: p.createdAt,
      })),
      nextInvitePoints: invitePointsFor(invitePoints.length),
    };
  }

  private async bestReplyCount(userId: string) {
    const { start, end } = dayWindow(POST_GETS_REPLIES_DAY);
    const posts = await this.prisma.post.findMany({
      where: { authorId: userId, status: 'published', createdAt: { gte: start, lt: end } },
      select: { id: true },
    });
    let best = 0;
    for (const p of posts) {
      const r = await this.prisma.comment.findMany({
        where: {
          postId: p.id,
          status: 'visible',
          authorId: { not: userId },
          author: { isSuspended: false, quizVerified: true },
        },
        distinct: ['authorId'],
        select: { authorId: true },
      });
      best = Math.max(best, r.length);
    }
    return best;
  }

  /** Small "is today's task done?" summary for the trophy dot in the header. */
  async getBadge(userId: string) {
    const phase = phaseAt();
    const day = dayAt();
    if (phase !== 'live' || !day) return { live: phase === 'live', joined: false, todayDone: true };
    const participant = await this.prisma.challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId: CHALLENGE.id, userId } },
    });
    if (!participant) return { live: true, joined: false, todayDone: false };
    const task = taskFor(day)!;
    if (task.check === 'invite_day') return { live: true, joined: true, todayDone: true };
    // Only parts that are open now: no pink dot at 9am for a part that opens at noon
    const rows = await this.prisma.challengePoint.findMany({
      where: { challengeId: CHALLENGE.id, userId, source: 'task', day },
      select: { part: true },
    });
    const openParts = partsOf(task).filter((p) => partIsOpen(day, p));
    return { live: true, joined: true, todayDone: openParts.every((p) => rows.some((r) => r.part === p.part)) };
  }

  /** Tasks completed since she last looked, for the "Day 7 done!" pop-up. */
  async takeCelebrations(userId: string) {
    const rows = await this.prisma.challengePoint.findMany({
      where: { challengeId: CHALLENGE.id, userId, source: 'task', celebratedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    if (rows.length === 0) return { items: [] };
    await this.prisma.challengePoint.updateMany({
      where: { id: { in: rows.map((r) => r.id) } },
      data: { celebratedAt: new Date() },
    });
    const total = await this.prisma.challengePoint.aggregate({
      where: { challengeId: CHALLENGE.id, userId },
      _sum: { amount: true },
    });
    const dayRows = await this.prisma.challengePoint.groupBy({
      by: ['day'],
      where: { challengeId: CHALLENGE.id, userId, source: 'task', day: { in: [...new Set(rows.map((r) => r.day!))] } },
      _count: { _all: true },
    });
    const doneByDay = new Map(dayRows.map((d) => [d.day!, d._count._all]));
    const doneRows = await this.prisma.challengePoint.findMany({
      where: { challengeId: CHALLENGE.id, userId, source: 'task', day: { in: [...doneByDay.keys()] } },
      select: { day: true, part: true },
    });
    const doneParts = new Set(doneRows.map((d) => partKey(d.day, d.part)));
    return {
      items: rows.map((r) => {
        const t = r.day ? taskFor(r.day) : undefined;
        const ofParts = t?.parts?.length || 0;
        return {
          day: r.day,
          points: r.amount,
          // Three-part days: which part, and how many of the day's parts are done now
          part: ofParts ? r.part : null,
          partsTotal: ofParts || null,
          partsDone: ofParts ? doneByDay.get(r.day!) || 0 : null,
          // The next part still to do opens later today (e.g. "Part 2 opens at 12pm")
          nextPart: ofParts ? this.nextPartLater(r.day!, doneParts) : null,
        };
      }),
      total: total._sum.amount || 0,
      today: dayAt(),
      totalDays: TOTAL_DAYS,
    };
  }

  /** "I've done it": check today's task straight away and say whether it counts. */
  async checkToday(userId: string) {
    const day = dayAt();
    if (!day) throw new BadRequestException(phaseAt() === 'before' ? 'The challenge starts on 1st December.' : 'The challenge has ended.');
    const joined = await this.prisma.challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId: CHALLENGE.id, userId } },
    });
    if (!joined) throw new BadRequestException('Join the challenge first.');
    await this.evaluateChallenge(userId);
    const rows = await this.prisma.challengePoint.findMany({
      where: { challengeId: CHALLENGE.id, userId, source: 'task', day },
      select: { part: true },
    });
    const parts = partsOf(taskFor(day)!);
    return {
      done: parts.every((p) => rows.some((r) => r.part === p.part)),
      // Three-part days: how many parts count so far
      partsDone: rows.length,
      partsTotal: parts.length,
      day,
    };
  }

  /** The next part of that day she hasn't done, if it opens later than now. */
  private nextPartLater(day: number, doneParts: Set<string>) {
    const next = partsOf(taskFor(day)!).find((p) => !doneParts.has(partKey(day, p.part)));
    if (!next || partIsOpen(day, next)) return null;
    return { part: next.part, opensAt: partOpensAt(day, next) };
  }


  // ---------------------------------------------------------------------------
  // Invites
  // ---------------------------------------------------------------------------

  /** Names and usernames that match what she is typing, so she can pick her friend. */
  async searchUsernames(userId: string, q: string) {
    const term = (q || '').trim().replace(/^@/, '');
    if (term.length < 2) return { items: [] };
    const rows = await this.prisma.profile.findMany({
      where: {
        userId: { not: userId },
        user: { isSuspended: false, role: 'MEMBER' },
        OR: [
          { username: { startsWith: term, mode: 'insensitive' } },
          { displayName: { contains: term, mode: 'insensitive' } },
        ],
      },
      select: { username: true, displayName: true, avatarUrl: true },
      orderBy: { createdAt: 'desc' },
      take: 6,
    });
    return { items: rows };
  }

  async addInvite(userId: string, rawName: string) {
    if (phaseAt() === 'before') throw new BadRequestException('You can add friends from 1st December, when the challenge starts.');
    if (phaseAt() === 'closed') throw new BadRequestException('The challenge has ended, so friends can no longer be added.');

    const participant = await this.prisma.challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId: CHALLENGE.id, userId } },
    });
    if (!participant) throw new BadRequestException('Join the challenge first, then add your friends.');

    const typed = (rawName || '').trim().replace(/^@/, '');
    if (!typed) throw new BadRequestException("Type your friend's name or username.");

    const select = {
      id: true,
      role: true,
      createdAt: true,
      isSuspended: true,
      quizVerified: true,
      profile: { select: { displayName: true } },
    } as const;
    // Her username first, then her name (as long as only one Bloomer has it)
    let friend = await this.prisma.user.findFirst({
      where: { profile: { is: { username: { equals: typed, mode: 'insensitive' } } } },
      select,
    });
    if (!friend) {
      const byName = await this.prisma.user.findMany({
        where: { profile: { is: { displayName: { equals: typed, mode: 'insensitive' } } } },
        select,
        take: 2,
      });
      if (byName.length > 1) {
        throw new BadRequestException(`More than one Bloomer is called ${typed}. Pick your friend from the list as you type.`);
      }
      friend = byName[0] || null;
    }
    if (!friend) {
      throw new BadRequestException(`We couldn't find "${typed}". Start typing her name and pick her from the list.`);
    }
    const name = friend.profile?.displayName || 'This Bloomer';

    if (friend.id === userId) throw new BadRequestException("That's you, sis! Add a friend you invited.");
    if (TEAM_ROLES.includes(friend.role)) throw new BadRequestException(`${name} is on the Ease & Bloom team, so she can't be added.`);
    if (friend.isSuspended) throw new BadRequestException(`${name} can't be added.`);
    if (friend.createdAt < CHALLENGE.startsAt) {
      throw new BadRequestException(
        `${name} was already on Ease & Bloom before the challenge began. Only friends who join from 1st December count.`,
      );
    }
    if (friend.createdAt > CHALLENGE.endsAt) {
      throw new BadRequestException(`${name} joined after the challenge ended.`);
    }
    if (!friend.quizVerified) {
      throw new BadRequestException(`${name} hasn't finished signing up yet. Once she has, you can add her.`);
    }

    const claimed = await this.prisma.challengePoint.findUnique({
      where: { challengeId_invitedUserId: { challengeId: CHALLENGE.id, invitedUserId: friend.id } },
    });
    if (claimed) {
      throw new BadRequestException(
        claimed.userId === userId ? `You've already added ${name}.` : `Another Bloomer has already added ${name}.`,
      );
    }
    // Two friends can't add each other for double points
    const reverse = await this.prisma.challengePoint.findFirst({
      where: { challengeId: CHALLENGE.id, userId: friend.id, invitedUserId: userId },
      select: { id: true },
    });
    if (reverse) throw new BadRequestException(`${name} has already added you, so you can't add her too.`);

    const already = await this.prisma.challengePoint.count({
      where: { challengeId: CHALLENGE.id, userId, source: 'invite' },
    });
    const amount = invitePointsFor(already);
    try {
      await this.prisma.challengePoint.create({
        data: {
          challengeId: CHALLENGE.id,
          userId,
          amount,
          source: 'invite',
          invitedUserId: friend.id,
          celebratedAt: new Date(),
        },
      });
    } catch (err) {
      if (isUniqueClash(err)) throw new BadRequestException(`Another Bloomer has already added ${name}.`);
      throw err;
    }
    return { added: true, name, points: amount, challenge: await this.getMyChallenge(userId) };
  }

  // ---------------------------------------------------------------------------
  // Admin: finding the winners
  // ---------------------------------------------------------------------------

  async getStandings() {
    const participants = await this.prisma.challengeParticipant.findMany({
      where: { challengeId: CHALLENGE.id },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            isSuspended: true,
            profile: { select: { username: true, displayName: true, avatarUrl: true } },
          },
        },
      },
    });
    const points = await this.prisma.challengePoint.findMany({
      where: { challengeId: CHALLENGE.id },
      orderBy: { createdAt: 'asc' },
    });
    const invitedIds = [...new Set(points.map((p) => p.invitedUserId).filter(Boolean) as string[])];
    const invited = invitedIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: invitedIds } },
          select: {
            id: true,
            createdAt: true,
            isSuspended: true,
            _count: { select: { posts: true, comments: true } },
            profile: { select: { username: true, displayName: true } },
          },
        })
      : [];
    const invitedMap = new Map(invited.map((u) => [u.id, u]));

    const byUser = new Map<string, typeof points>();
    for (const p of points) {
      if (!byUser.has(p.userId)) byUser.set(p.userId, []);
      byUser.get(p.userId)!.push(p);
    }

    const rows = participants.map((part) => {
      const mine = byUser.get(part.userId) || [];
      const tasks = mine.filter((p) => p.source === 'task');
      const invites = mine.filter((p) => p.source === 'invite');
      const total = mine.reduce((s, p) => s + p.amount, 0);
      const last = mine.length ? mine[mine.length - 1].createdAt : null;
      const isTeam = TEAM_ROLES.includes(part.user.role);
      return {
        userId: part.userId,
        username: part.user.profile?.username || null,
        displayName: part.user.profile?.displayName || 'Member',
        avatarUrl: part.user.profile?.avatarUrl || null,
        joinedAt: part.joinedAt,
        total,
        tasksDone: new Set(tasks.map((t) => t.day)).size,
        partsDone: tasks.length,
        taskPoints: tasks.reduce((s, p) => s + p.amount, 0),
        invitePoints: invites.reduce((s, p) => s + p.amount, 0),
        reachedScoreAt: last,
        daysDone: [...new Set(tasks.map((t) => t.day))].sort((a, b) => (a || 0) - (b || 0)),
        // Team members and suspended accounts can't win
        eligible: !isTeam && !part.user.isSuspended,
        notEligibleReason: isTeam ? 'Team account' : part.user.isSuspended ? 'Suspended' : null,
        friends: invites.map((p) => {
          const f = invitedMap.get(p.invitedUserId!);
          return {
            username: f?.profile?.username || null,
            displayName: f?.profile?.displayName || 'Member',
            joinedAt: f?.createdAt || null,
            posts: f?._count.posts || 0,
            replies: f?._count.comments || 0,
            isSuspended: Boolean(f?.isSuspended),
            addedAt: p.createdAt,
          };
        }),
      };
    });

    rows.sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (b.total !== a.total) return b.total - a.total;
      // Ties: whoever reached her final score first
      const at = a.reachedScoreAt ? a.reachedScoreAt.getTime() : Infinity;
      const bt = b.reachedScoreAt ? b.reachedScoreAt.getTime() : Infinity;
      return at - bt;
    });

    let rank = 0;
    return {
      challenge: { name: CHALLENGE.name, startsAt: CHALLENGE.startsAt, endsAt: CHALLENGE.endsAt },
      phase: phaseAt(),
      day: dayAt(),
      participants: rows.length,
      rows: rows.map((r) => ({ ...r, rank: r.eligible ? ++rank : null })),
    };
  }

  // ---------------------------------------------------------------------------
  // The daily schedule (every minute, Lagos time)
  // ---------------------------------------------------------------------------

  /** Runs a job once only, even across restarts. */
  private async once(key: string, job: () => Promise<void>) {
    try {
      await this.prisma.challengeJobRun.create({ data: { key: `${CHALLENGE.id}:${key}` } });
    } catch (err) {
      if (isUniqueClash(err)) return;
      throw err;
    }
    try {
      await job();
    } catch (err) {
      // Let the next tick try again instead of skipping it for good
      await this.prisma.challengeJobRun.deleteMany({ where: { key: `${CHALLENGE.id}:${key}` } }).catch(() => undefined);
      throw err;
    }
  }

  async tick(now = new Date()) {
    if (this.ticking) return;
    this.ticking = true;
    try {
      await this.syncPins(now);
      const day = dayAt(now);
      if (!day) return;
      const { hour } = lagosClock(now);
      const task = taskFor(day)!;

      // 08:00: "Day X is live" (not repeated if the server was down until the evening)
      if (hour >= 8 && hour < 19) {
        await this.once(`reminder:${day}`, () => this.sendToParticipants('challenge_day', day));
      }
      // 19:00: a gentle nudge, only to those who haven't done today's task
      if (hour >= 19 && task.check !== 'invite_day') {
        await this.once(`nudge:${day}`, () => this.sendToParticipants('challenge_nudge', day, true));
      }
      // Every hour: re-check today for everyone, in case anything was missed
      await this.once(`reconcile:${day}:${hour}`, () => this.reconcile());
    } catch (err: any) {
      this.logger.warn(`Challenge schedule failed: ${err?.message || err}`);
    } finally {
      this.ticking = false;
    }
  }

  async reconcile() {
    const people = await this.prisma.challengeParticipant.findMany({
      where: { challengeId: CHALLENGE.id },
      select: { userId: true },
    });
    for (const p of people) {
      await this.evaluateChallenge(p.userId).catch((err) =>
        this.logger.warn(`Challenge re-check failed for one member: ${err?.message || err}`),
      );
    }
  }

  private async sendToParticipants(eventType: 'challenge_day' | 'challenge_nudge', day: number, onlyNotDone = false) {
    const people = await this.prisma.challengeParticipant.findMany({
      where: { challengeId: CHALLENGE.id, user: { isSuspended: false } },
      select: { userId: true },
    });
    let recipients = people.map((p) => p.userId);
    if (onlyNotDone) {
      const done = await this.prisma.challengePoint.groupBy({
        by: ['userId'],
        where: { challengeId: CHALLENGE.id, source: 'task', day, userId: { in: recipients } },
        _count: { _all: true },
      });
      const needed = partsOf(taskFor(day)!).length;
      const doneIds = new Set(done.filter((d) => d._count._all >= needed).map((d) => d.userId));
      recipients = recipients.filter((id) => !doneIds.has(id));
    }
    // One write for everyone, so a failure can be retried without sending twice
    await this.prisma.notification.createMany({
      data: recipients.map((recipientId) => ({
        recipientId,
        actorId: null,
        eventType,
        entityType: 'challenge',
        entityId: String(day),
      })),
    });
    this.logger.log(`Challenge ${eventType} for Day ${day} sent to ${recipients.length} members.`);
  }

  /** Pins the Day 7 and Day 24 questions at midnight and unpins them when the day ends. */
  private async syncPins(now: Date) {
    const day = dayAt(now);
    for (const task of TASKS.filter((t) => pinnedQuestionFor(t))) {
      const pin = await this.prisma.challengePin.findUnique({
        where: { challengeId_day: { challengeId: CHALLENGE.id, day: task.day } },
      });
      if (day === task.day && !pin) {
        const hostId = await this.hostUserId();
        if (!hostId) {
          this.logger.warn('No account to post the pinned challenge question from.');
          continue;
        }
        await this.once(`pin:${task.day}`, async () => {
          const post = await this.prisma.post.create({
            data: { authorId: hostId, content: pinnedQuestionFor(task)!, status: 'published', isPinned: true, pinKind: 'challenge' },
          });
          await this.prisma.challengePin.create({
            data: { challengeId: CHALLENGE.id, day: task.day, postId: post.id },
          });
          this.logger.log(`Pinned the Day ${task.day} challenge question.`);
        });
      } else if (pin && !pin.unpinnedAt && day !== task.day) {
        await this.prisma.post.updateMany({ where: { id: pin.postId }, data: { isPinned: false } });
        await this.prisma.challengePin.update({
          where: { challengeId_day: { challengeId: CHALLENGE.id, day: task.day } },
          data: { unpinnedAt: now },
        });
        this.logger.log(`Unpinned the Day ${task.day} challenge question.`);
      }
    }
  }

  /**
   * The mod account that posts for the team (Sisi Eko). With
   * `allowFounder: false` it returns null instead of falling back to the founder.
   */
  async hostUserId({ allowFounder = true } = {}): Promise<string | null> {
    if (CHALLENGE.hostUsername) {
      const p = await this.prisma.profile.findFirst({
        where: { username: { equals: CHALLENGE.hostUsername, mode: 'insensitive' } },
        select: { userId: true, user: { select: { role: true } } },
      });
      if (p && TEAM_ROLES.includes(p.user.role)) return p.userId;
      this.logger.warn(`CHALLENGE_HOST_USERNAME @${CHALLENGE.hostUsername} is not a team account; looking for ${CHALLENGE.hostName}.`);
    }
    // The pinned questions come from the mod, Sisi Eko (by her name or her username)
    const compact = CHALLENGE.hostName.replace(/\s+/g, '');
    const host = await this.prisma.user.findFirst({
      where: {
        role: { in: TEAM_ROLES as any },
        isSuspended: false,
        profile: {
          is: {
            OR: [
              { displayName: { equals: CHALLENGE.hostName, mode: 'insensitive' } },
              { username: { equals: compact, mode: 'insensitive' } },
              { username: { equals: CHALLENGE.hostName.replace(/\s+/g, '_'), mode: 'insensitive' } },
            ],
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (host) return host.id;
    if (!allowFounder) return null;
    this.logger.warn(`No team account called ${CHALLENGE.hostName}; posting the pinned question from the founder.`);
    const founder = await this.prisma.user.findFirst({
      where: { role: 'SUPER_ADMIN', isSuspended: false, profile: { isNot: null } },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    return founder?.id || null;
  }
}
