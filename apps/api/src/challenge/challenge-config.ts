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
  | 'invite_day';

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
};

export const MIN_POST_CHARS = 20;
export const MIN_IMAGE_POST_CHARS = 10;
export const MIN_COMMENT_CHARS = 5;

export const TASKS: ChallengeTask[] = [
  { day: 1, title: 'Add a profile photo and bio.', points: 3, check: 'profile_complete' },
  { day: 2, title: 'Say hi! Post a fun intro about your hobbies and interests. Nothing serious.', points: 4, check: 'post_created', needsPost: true },
  { day: 3, title: 'Join a community that interests you and make your first post there.', points: 4, check: 'community_post' },
  { day: 4, title: 'Share one small thing that motivates you every day.', points: 4, check: 'post_created', needsPost: true },
  { day: 5, title: 'Invite your friends and add their usernames on your challenge page.', points: 0, check: 'invite_day' },
  { day: 6, title: "Comment on 3 posts from women you don't know yet.", points: 3, check: 'comments_on_strangers', count: 3 },
  {
    day: 7,
    title: 'Reply to today’s pinned question: “What are you grateful for this year?”',
    points: 3,
    check: 'pinned_reply',
    pinnedQuestion: 'Day 7 of our December Challenge 🌸\n\nWhat are you grateful for this year? Reply below and tell us.',
  },
  { day: 8, title: 'Share a wellness tip that has helped you live a healthier life.', points: 4, check: 'post_created', needsPost: true },
  { day: 9, title: 'Find 2 stories on the Explore page and leave a comment on each.', points: 3, check: 'explore_comments', count: 2 },
  { day: 10, title: 'Post a quote that inspires you.', points: 4, check: 'post_created', needsPost: true },
  { day: 11, title: 'Give a friend on the app a shout-out and tag her.', points: 4, check: 'post_with_mentions', count: 1, needsPost: true },
  { day: 12, title: 'Listen to the “Sisterhood and Why We Need It” episode and post your biggest takeaway.', points: 4, check: 'post_created', needsPost: true },
  { day: 13, title: 'Invite more friends and add their usernames on your challenge page.', points: 0, check: 'invite_day' },
  { day: 14, title: "Post one hot take you'll always stand on.", points: 4, check: 'post_created', needsPost: true },
  { day: 15, title: 'Share one piece of advice that has always helped you.', points: 4, check: 'post_created', needsPost: true },
  { day: 16, title: 'Spread the love by leaving encouraging comments on 5 different posts.', points: 4, check: 'comments_on_posts', count: 5 },
  { day: 17, title: 'Post one win from this year that you want to celebrate, big or small.', points: 4, check: 'post_created', needsPost: true },
  { day: 18, title: 'Share what you do to lift your mood on a hard day.', points: 4, check: 'post_created', needsPost: true },
  { day: 19, title: 'Start a conversation that gets 5 replies on one of your posts.', points: 4, check: 'post_gets_replies', count: 5, needsPost: true },
  { day: 20, title: 'Post a favourite photo from your gallery.', points: 4, check: 'post_with_image', needsPost: true },
  { day: 21, title: 'Post your favourite thing about this time of year.', points: 4, check: 'post_created', needsPost: true },
  { day: 22, title: 'Tag a Bloomer who made your month better in a thank-you post.', points: 4, check: 'post_with_mentions', count: 1, needsPost: true },
  { day: 23, title: "Share one goal you're carrying into the new year.", points: 4, check: 'post_created', needsPost: true },
  {
    day: 24,
    title: "Reply to today's pinned post with an honest review of Ease & Bloom and what you'd love to see next.",
    points: 5,
    check: 'pinned_reply',
    pinnedQuestion:
      "Day 24 of our December Challenge 🌸\n\nWe'd love your honest review of Ease & Bloom. What do you love, and what would you love to see next? Reply below.",
  },
  { day: 25, title: 'Drop a heartfelt end-of-year note in the community and tag 3 women who made your year special.', points: 7, check: 'post_with_mentions', count: 3, needsPost: true },
];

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

/** At least 3 real words, so "aaaaaaaaaaaaaaaaaaaa" can't win points. */
export function looksLikeRealWriting(text: string, minChars: number) {
  const t = (text || '').trim();
  if (t.length < minChars) return false;
  if (minChars < MIN_IMAGE_POST_CHARS) return /[a-z0-9]/i.test(t);
  const words = new Set(t.toLowerCase().split(/[^a-z0-9']+/i).filter((w) => w.length >= 2));
  return words.size >= 3;
}
