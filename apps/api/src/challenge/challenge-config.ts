/**
 * The Ease & Bloom 25-Day December Challenge.
 *
 * Every time here is Lagos time (UTC+1 all year). The start and end can be
 * moved with CHALLENGE_START / CHALLENGE_END (ISO times) for testing; the
 * challenge closes by itself at the end time, there is no switch.
 */

export type CheckType =
  | 'profile_complete'
  | 'post_created'
  | 'community_post'
  | 'comments_on_strangers'
  | 'comments_on_posts'
  | 'explore_comments'
  | 'pinned_reply'
  | 'post_with_mentions'
  | 'post_gets_replies'
  | 'post_with_image'
  | 'like_and_comment'
  | 'invite_day'
  /** A three-part day: the parts carry the real checks */
  | 'parts';

export interface ChallengeTask {
  day: number;
  title: string;
  points: number;
  check: CheckType;
  /** How many (comments, mentions, replies) the check needs */
  count?: number;
  /** The question pinned to the feed on this day (pinned_reply days) */
  pinnedQuestion?: string;
  /** True when the task is done by writing a post (shows "Do it now") */
  needsPost?: boolean;
  /** Three-part days: each part is checked and awarded on its own */
  parts?: ChallengePart[];
}

export interface ChallengePart {
  /** 1-3 on a three-part day, 0 for a one-task day */
  part: number;
  title: string;
  points: number;
  check: CheckType;
  count?: number;
  needsPost?: boolean;
  pinnedQuestion?: string;
  /** The words on this part's button */
  button?: string;
  /** A quick question ("your mood in three words"): a short answer counts */
  short?: boolean;
  /** Lagos hour the part opens (0 = midnight). Open until the day ends. */
  opensAtHour?: number;
}

export const CHALLENGE = {
  id: 'december-2026',
  name: 'Ease & Bloom 25-Day December Challenge',
  // 2026-12-01 00:00 Lagos
  startsAt: new Date(process.env.CHALLENGE_START || '2026-11-30T23:00:00.000Z'),
  // 2026-12-25 23:59:59 Lagos
  endsAt: new Date(process.env.CHALLENGE_END || '2026-12-25T22:59:59.999Z'),
  winnersRevealed: '26th December',
  /** Points for each of her first INVITE_FULL_POINTS_FOR friends, then INVITE_EXTRA_POINTS each */
  invitePoints: 3,
  inviteFullPointsFor: 3,
  inviteExtraPoints: 1,
  /** Phone/email alerts for the daily reminder and evening nudge (in-app always on) */
  pushReminders: process.env.CHALLENGE_PUSH_REMINDERS === 'true',
  /** The account that posts the pinned questions (username); falls back to the founder */
  hostUsername: (process.env.CHALLENGE_HOST_USERNAME || '').trim().replace(/^@/, ''),
  /** Otherwise the team account with this name (or username, e.g. @SisiEko) posts them */
  hostName: (process.env.CHALLENGE_HOST_NAME || 'Sisi Eko').trim(),
};

export const MIN_POST_CHARS = 20;
export const MIN_IMAGE_POST_CHARS = 10;
export const MIN_COMMENT_CHARS = 5;

const P = (part: number, title: string, points: number, button: string, extra: Partial<ChallengePart> = {}): ChallengePart => ({
  part,
  title,
  points,
  button,
  check: 'post_created',
  needsPost: true,
  ...extra,
});

/** A day with three parts: each is checked and awarded on its own. */
/**
 * When each part opens (Lagos time), so members come back through the day:
 * Part 1 from midnight, Part 2 from noon, Part 3 from 6pm. A part stays open
 * until midnight, so someone who only comes on at night can still do all three.
 */
export const PART_OPENS_AT_HOUR: Record<number, number> = { 1: 0, 2: 12, 3: 18 };

function threeParts(day: number, parts: ChallengePart[]): ChallengeTask {
  return {
    day,
    title: 'Three little tasks today. Do one, two or all three.',
    points: parts.reduce((s, p) => s + p.points, 0),
    check: 'parts',
    parts: parts.map((p) => ({ ...p, opensAtHour: PART_OPENS_AT_HOUR[p.part] ?? 0 })),
  };
}

export const TASKS: ChallengeTask[] = [
  { day: 1, title: 'Add a profile photo and bio.', points: 3, check: 'profile_complete' },
  { day: 2, title: 'Say hi! Post a fun intro about your hobbies and interests. Nothing serious.', points: 4, check: 'post_created', needsPost: true },
  { day: 3, title: 'Join a community that interests you and make your first post there.', points: 4, check: 'community_post' },
  { day: 4, title: 'Share one small thing that motivates you every day.', points: 4, check: 'post_created', needsPost: true },
  { day: 5, title: 'Invite your friends and add their usernames on your challenge page.', points: 0, check: 'invite_day' },
  threeParts(6, [
    P(1, 'Describe your mood today in three words.', 2, 'Share my mood', { short: true }),
    P(2, "Comment on 3 posts from women you don't know yet.", 3, 'Comment now', { check: 'comments_on_strangers', count: 3, needsPost: false }),
    P(3, "Ask the Bloomers one question you've always wanted other women's opinion on.", 3, 'Ask my question'),
  ]),
  {
    day: 7,
    title: 'Reply to today’s pinned question: “What are you grateful for this year?”',
    points: 3,
    check: 'pinned_reply',
    pinnedQuestion: 'Day 7 of our December Challenge 🌸\n\nWhat are you grateful for this year? Reply below and tell us.',
  },
  threeParts(8, [
    P(1, 'What did you have for breakfast today?', 2, 'Share my breakfast', { short: true }),
    P(2, 'Share a wellness tip that has helped you live a healthier life.', 4, 'Share my tip'),
    P(3, "What's one healthy habit you struggle to keep? Ask the Bloomers how they stick to it.", 3, 'Ask the Bloomers'),
  ]),
  { day: 9, title: 'Find 2 posts on the explore page, then like them and leave a comment on each.', points: 3, check: 'like_and_comment', count: 2 },
  threeParts(10, [
    P(1, 'What song is on repeat for you right now?', 2, 'Share my song', { short: true }),
    P(2, 'Post a quote that inspires you.', 4, 'Share my quote'),
    P(3, 'Share a moment this year when you really needed those words.', 3, 'Share my moment'),
  ]),
  { day: 11, title: 'Give a friend on the app a shout-out and tag her.', points: 4, check: 'post_with_mentions', count: 1, needsPost: true },
  threeParts(12, [
    P(1, 'Who was your best friend growing up, and what did you love doing together?', 2, 'Share my memory', { short: true }),
    P(2, 'Listen to the “Sisterhood and Why We Need It” episode and post your biggest takeaway.', 4, 'Share my takeaway'),
    P(3, 'What do you look for in a true friend?', 3, 'Share my answer'),
  ]),
  { day: 13, title: 'Invite more friends and add their usernames on your challenge page.', points: 0, check: 'invite_day' },
  threeParts(14, [
    P(1, "What's your comfort drink, and when do you reach for it?", 2, 'Share my drink', { short: true }),
    P(2, "Post one hot take you'll always stand on.", 4, 'Share my hot take'),
    P(3, "Ask the Bloomers for their take on something you've been wondering about.", 3, 'Ask the Bloomers'),
  ]),
  { day: 15, title: 'Share one piece of advice that has always helped you.', points: 4, check: 'post_created', needsPost: true },
  threeParts(16, [
    P(1, "Share one thing you're proud of yourself for this week.", 2, 'Share my proud moment', { short: true }),
    P(2, 'Spread the love by leaving encouraging comments on 5 different posts.', 4, 'Comment now', { check: 'comments_on_posts', count: 5, needsPost: false }),
    P(3, "What's one thing you wish people told you more often?", 3, 'Share my answer'),
  ]),
  { day: 17, title: 'Post one win from this year that you want to celebrate, big or small.', points: 4, check: 'post_created', needsPost: true },
  threeParts(18, [
    P(1, 'How is your day starting?', 2, 'Share my morning', { short: true }),
    P(2, 'Share what you do to lift your mood on a hard day.', 4, 'Share what helps'),
    P(3, "Is there something on your mind you'd like advice on? Share it with the Bloomers.", 3, 'Ask for advice'),
  ]),
  { day: 19, title: 'Start a conversation that gets 5 replies on one of your posts.', points: 4, check: 'post_gets_replies', count: 5, needsPost: true },
  threeParts(20, [
    P(1, 'Describe your perfect lazy day.', 2, 'Share my lazy day', { short: true }),
    P(2, 'Post a favourite photo from your gallery and tell us the story behind it.', 4, 'Post my photo', { check: 'post_with_image' }),
    P(3, 'Share a place you dream of visiting one day, and why.', 3, 'Share my dream place'),
  ]),
  { day: 21, title: 'Post your favourite thing about this time of year.', points: 4, check: 'post_created', needsPost: true },
  threeParts(22, [
    P(1, "What's one small thing that made you smile today?", 2, 'Share my smile', { short: true }),
    P(2, 'Tag a Bloomer who made your month better in a thank-you post.', 4, 'Write my thank-you', { check: 'post_with_mentions', count: 1 }),
    P(3, 'Ask the Bloomers for advice on life, love or career.', 3, 'Ask for advice'),
  ]),
  { day: 23, title: "Share one goal you're carrying into the new year.", points: 4, check: 'post_created', needsPost: true },
  threeParts(24, [
    P(1, 'What are your plans for the holidays?', 2, 'Share my plans', { short: true }),
    P(2, "Reply to today's pinned post with an honest review of Ease & Bloom and what you'd love to see next.", 5, 'Answer now', {
      check: 'pinned_reply',
      needsPost: false,
      pinnedQuestion:
        "Day 24 of our December Challenge 🌸\n\nWe'd love your honest review of Ease & Bloom. What do you love, and what would you love to see next? Reply below.",
    }),
    P(3, 'Share a family tradition you love.', 3, 'Share my tradition'),
  ]),
  { day: 25, title: 'Drop a heartfelt end-of-year note in the community and tag 3 women who made your year special.', points: 7, check: 'post_with_mentions', count: 3, needsPost: true },
];

/**
 * The parts of a day. A one-task day is a single part numbered 0; a
 * three-part day has parts 1, 2 and 3.
 */
export function partsOf(task: ChallengeTask): ChallengePart[] {
  if (task.parts?.length) return task.parts;
  return [
    {
      part: 0,
      title: task.title,
      points: task.points,
      check: task.check,
      count: task.count,
      needsPost: task.needsPost,
      pinnedQuestion: task.pinnedQuestion,
    },
  ];
}

/** The pinned question for a day, if one of its parts has one. */
export function pinnedQuestionFor(task: ChallengeTask): string | undefined {
  return partsOf(task).find((p) => p.pinnedQuestion)?.pinnedQuestion;
}

export const TOTAL_DAYS = TASKS.length;
export const TEAM_ROLES = ['MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN'];

const DAY_MS = 24 * 60 * 60 * 1000;
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

export type ChallengePhase = 'before' | 'live' | 'closed';

export function phaseAt(now = new Date()): ChallengePhase {
  if (now < CHALLENGE.startsAt) return 'before';
  if (now > CHALLENGE.endsAt) return 'closed';
  return 'live';
}

/** Which challenge day it is (1-25), or null outside the challenge. */
export function dayAt(now = new Date()): number | null {
  if (phaseAt(now) !== 'live') return null;
  const day = Math.floor((now.getTime() - CHALLENGE.startsAt.getTime()) / DAY_MS) + 1;
  return day >= 1 && day <= TOTAL_DAYS ? day : null;
}

/** The start and end of a challenge day (Lagos midnight to midnight). */
export function dayWindow(day: number) {
  const start = new Date(CHALLENGE.startsAt.getTime() + (day - 1) * DAY_MS);
  const end = new Date(Math.min(start.getTime() + DAY_MS, CHALLENGE.endsAt.getTime() + 1));
  return { start, end };
}

/**
 * What to store on a post or comment: the day, when she started it from that
 * day's challenge button today; otherwise 0 (doesn't count for the challenge).
 */
export function challengeDayFrom(requested?: number | null): number {
  const today = dayAt();
  return requested && today && requested === today ? today : 0;
}

/**
 * Which part of today's three-part task it was started from (1-3), or null.
 * Only kept when the day matches too, so a post counts for one part at most.
 */
export function challengePartFrom(requestedDay?: number | null, requestedPart?: number | null): number | null {
  const day = challengeDayFrom(requestedDay);
  if (!day || !requestedPart) return null;
  const part = taskFor(day)?.parts?.find((p) => p.part === requestedPart);
  // A part that hasn't opened yet doesn't count
  return part && partIsOpen(day, part) ? requestedPart : null;
}

/** When a part opens (a one-task day's single part opens at midnight). */
export function partOpensAt(day: number, part: { opensAtHour?: number }) {
  return new Date(dayWindow(day).start.getTime() + (part.opensAtHour || 0) * 60 * 60 * 1000);
}

export function partIsOpen(day: number, part: { opensAtHour?: number }, now = new Date()) {
  return now >= partOpensAt(day, part);
}

export function taskFor(day: number): ChallengeTask | undefined {
  return TASKS.find((t) => t.day === day);
}

/** Lagos hour and minute right now. */
export function lagosClock(now = new Date()) {
  const l = new Date(now.getTime() + LAGOS_OFFSET_MS);
  return { hour: l.getUTCHours(), minute: l.getUTCMinutes() };
}

/** Points the next invite is worth, given how many friends she has already added. */
export function invitePointsFor(alreadyInvited: number) {
  return alreadyInvited < CHALLENGE.inviteFullPointsFor ? CHALLENGE.invitePoints : CHALLENGE.inviteExtraPoints;
}

export const MIN_SHORT_ANSWER_CHARS = 8;

/** Quick questions: 2 real words are enough ("Jollof rice", "Calm Down by Rema"). */
export function looksLikeShortAnswer(text: string) {
  const t = (text || '').trim();
  if (t.length < MIN_SHORT_ANSWER_CHARS) return false;
  const words = new Set(t.toLowerCase().split(/[^a-z0-9']+/i).filter((w) => w.length >= 2));
  return words.size >= 2;
}

/** At least 3 real words, so "aaaaaaaaaaaaaaaaaaaa" can't win points. */
export function looksLikeRealWriting(text: string, minChars: number) {
  const t = (text || '').trim();
  if (t.length < minChars) return false;
  if (minChars < MIN_IMAGE_POST_CHARS) return /[a-z0-9]/i.test(t);
  const words = new Set(t.toLowerCase().split(/[^a-z0-9']+/i).filter((w) => w.length >= 2));
  return words.size >= 3;
}
