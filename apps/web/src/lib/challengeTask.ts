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
  explore_comments: 'storyComment',
  community_post: 'communityPost',
};

/** The next midnight in Lagos, as a timestamp. */
function nextLagosMidnight(now = Date.now()) {
  const lagos = now + LAGOS_OFFSET_MS;
  return lagos - (lagos % DAY_MS) + DAY_MS - LAGOS_OFFSET_MS;
}

export function startChallengeTask(day: number, check: string) {
  if (!KIND_FOR_CHECK[check]) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ day, kind: KIND_FOR_CHECK[check], until: nextLagosMidnight() }));
  } catch {
    // Private mode: nothing to remember
  }
}

/** The challenge day to send with this action, or undefined when it isn't for the challenge. */
export function challengeDayFor(kind: Kind): number | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return undefined;
    const t = JSON.parse(raw);
    if (!t || typeof t.day !== 'number' || Date.now() >= t.until) {
      localStorage.removeItem(KEY);
      return undefined;
    }
    return t.kind === kind ? t.day : undefined;
  } catch {
    return undefined;
  }
}
