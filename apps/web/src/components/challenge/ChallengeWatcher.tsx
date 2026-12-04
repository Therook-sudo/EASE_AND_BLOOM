'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { apiRequest, ACTIVITY_EVENT } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';

/** Tells the challenge page (and the trophy dot) to refresh */
export const CHALLENGE_UPDATED_EVENT = 'eb:challenge-updated';
/** Ask the watcher to look for finished tasks right now (e.g. after "I've done it") */
export const CHALLENGE_CHECK_NOW_EVENT = 'eb:challenge-check-now';

interface CelebrationItem {
  day: number;
  points: number;
  /** Three-part days: which part, and how many of the day's parts are done now */
  part?: number | null;
  partsTotal?: number | null;
  partsDone?: number | null;
  /** The next part opens later today */
  nextPart?: { part: number; opensAt: string } | null;
}

/** "12pm", "6pm" in Lagos time */
function lagosHour(iso: string) {
  const h = Number(new Date(iso).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hour12: false }));
  if (h === 12) return '12pm';
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

interface Celebration {
  items: CelebrationItem[];
  total: number;
  today: number | null;
  totalDays: number;
}

/**
 * When a challenge task is finished, a small pop-up says so (wherever she is
 * in the app), shows her new total and what happens next. Points are added
 * automatically; this is just the good news.
 */
export function ChallengeWatcher() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [shown, setShown] = useState<Celebration | null>(null);
  // Each finished part gets its own pop-up, one after another
  const [index, setIndex] = useState(0);

  const check = useCallback(async () => {
    try {
      const res = await apiRequest<Celebration>('/challenge/celebrations');
      if (res?.items?.length) {
        setShown(res);
        setIndex(0);
        window.dispatchEvent(new Event(CHALLENGE_UPDATED_EVENT));
      }
    } catch {
      // quiet: the challenge is a bonus, never an error
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const soon = () => {
      if (timer) clearTimeout(timer);
      // The server checks in the background, so give it a moment
      timer = setTimeout(check, 2500);
    };
    check();
    window.addEventListener(ACTIVITY_EVENT, soon);
    window.addEventListener(CHALLENGE_CHECK_NOW_EVENT, check);
    const interval = setInterval(check, 2 * 60 * 1000);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener(ACTIVITY_EVENT, soon);
      window.removeEventListener(CHALLENGE_CHECK_NOW_EVENT, check);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, check]);

  if (!shown) return null;
  // Parts are shown one at a time; whole days that arrive together share one pop-up
  const partItems = shown.items.filter((i) => i.part);
  const dayItems = shown.items.filter((i) => !i.part);
  const steps: CelebrationItem[][] = [...(dayItems.length ? [dayItems] : []), ...partItems.map((i) => [i])];
  const step = steps[Math.min(index, steps.length - 1)];
  const isLastStep = index >= steps.length - 1;
  const close = () => (isLastStep ? setShown(null) : setIndex(index + 1));
  const latest = step[step.length - 1];
  const earned = step.reduce((s, i) => s + i.points, 0);
  const lastDay = shown.today === shown.totalDays || shown.today === null;
  const isPart = Boolean(latest.part);
  const partsLeft = isPart ? Math.max(0, (latest.partsTotal || 3) - (latest.partsDone || 0)) : 0;
  const heading = isPart
    ? `Day ${latest.day} · Part ${latest.part} done!`
    : step.length > 1
    ? 'Tasks done!'
    : `Day ${latest.day} done!`;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/30 px-6 animate-in fade-in duration-200"
      onClick={close}
    >
      <div
        role="dialog"
        aria-label={heading}
        className="relative w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-3 top-3 rounded-full p-1.5 text-stone-400 hover:bg-stone-100"
        >
          <X className="h-4 w-4" />
        </button>
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FE6CC5]">
          <Check className="h-6 w-6 text-white" strokeWidth={3} />
        </span>
        <p className="mt-4 text-lg font-bold text-[#2C2623]">
          {heading}
        </p>
        <p className="mt-1 text-sm text-stone-600">
          You earned <span className="font-bold text-[#E0479E]">{earned} points</span>. You now have {shown.total} in total.
        </p>
        <p className="mt-3 text-xs leading-relaxed text-stone-500">
          {isPart && partsLeft > 0 && latest.day === shown.today && latest.nextPart
            ? `${latest.partsDone} of ${latest.partsTotal} parts done today. Part ${latest.nextPart.part} opens at ${lagosHour(latest.nextPart.opensAt)}, so come back then for more points.`
            : isPart && partsLeft > 0 && latest.day === shown.today
            ? `${latest.partsDone} of ${latest.partsTotal} parts done today. ${
                partsLeft === 1
                  ? 'One part is still open until midnight. Start it with its button on the challenge page.'
                  : `${partsLeft} parts are still open until midnight. Start each with its own button on the challenge page.`
              }`
            : isPart && partsLeft === 0
            ? `All ${latest.partsTotal} parts done today! ${lastDay ? "We'll share the winners on 26th December." : "Tomorrow's task opens at midnight."}`
            : lastDay
            ? "That's every day done! We'll share the winners on 26th December."
            : `Tomorrow's task opens at midnight. We'll remind you in the morning.`}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={close}
            className="rounded-full bg-[#FE6CC5] py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#E02885]"
          >
            {isLastStep ? 'Lovely' : 'Next'}
          </button>
          <Link
            href="/challenge"
            onClick={() => setShown(null)}
            className="text-xs font-semibold text-[#B5176F] hover:underline"
          >
            See my challenge
          </Link>
        </div>
      </div>
    </div>
  );
}
