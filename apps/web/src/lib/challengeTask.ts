'use client';

/**
 * Only what she starts from the challenge page counts for the challenge.
 * Tapping the day's button ("Comment now", "Find a community"...) starts the
 * task on this device until midnight Lagos time; posts and comments made for
 * that task meanwhile are sent with the day number.
 */

const KEY = 'ease_bloom_challenge_task';
const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

type Kind = 'comment' | 'storyComment' | 'communityPost';

const KIND_FOR_CHECK: Record<string, Kind> = {
  comments_on_posts: 'comment',
  comments_on_strangers: 'comment',
  pinned_reply: 'comment',
  like_and_comment: 'comment',
  explore_comments: 'storyComment',
  community_post: 'communityPost',
};

/** The next midnight in Lagos, as a timestamp. */
function nextLagosMidnight(now = Date.now()) {
  const lagos = now + LAGOS_OFFSET_MS;
  return lagos - (lagos % DAY_MS) + DAY_MS - LAGOS_OFFSET_MS;
}

/** `part` is the part of a three-part day (1-3) whose button she tapped. */
export function startChallengeTask(day: number, check: string, part?: number | null) {
  if (!KIND_FOR_CHECK[check]) return;
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ day, part: part || null, kind: KIND_FOR_CHECK[check], until: nextLagosMidnight() }),
    );
  } catch {
    // Private mode: nothing to remember
  }
}

/**
 * What to send with this action so it counts for the challenge:
 * { challengeDay, challengePart }, or {} when it isn't for the challenge.
 */
export function challengeFor(kind: Kind): { challengeDay?: number; challengePart?: number } {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const t = JSON.parse(raw);
    if (!t || typeof t.day !== 'number' || Date.now() >= t.until) {
      localStorage.removeItem(KEY);
      return {};
    }
    if (t.kind !== kind) return {};
    return typeof t.part === 'number' ? { challengeDay: t.day, challengePart: t.part } : { challengeDay: t.day };
  } catch {
    return {};
  }
}
