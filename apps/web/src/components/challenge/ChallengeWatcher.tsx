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

interface Celebration {
  items: { day: number; points: number }[];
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

  const check = useCallback(async () => {
    try {
      const res = await apiRequest<Celebration>('/challenge/celebrations');
      if (res?.items?.length) {
        setShown(res);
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
  const latest = shown.items[shown.items.length - 1];
  const earned = shown.items.reduce((s, i) => s + i.points, 0);
  const lastDay = shown.today === shown.totalDays || shown.today === null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/30 px-6 animate-in fade-in duration-200"
      onClick={() => setShown(null)}
    >
      <div
        role="dialog"
        aria-label={`Day ${latest.day} done`}
        className="relative w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setShown(null)}
          aria-label="Close"
          className="absolute right-3 top-3 rounded-full p-1.5 text-stone-400 hover:bg-stone-100"
        >
          <X className="h-4 w-4" />
        </button>
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FE6CC5]">
          <Check className="h-6 w-6 text-white" strokeWidth={3} />
        </span>
        <p className="mt-4 text-lg font-bold text-[#2C2623]">
          {shown.items.length > 1 ? 'Tasks done!' : `Day ${latest.day} done!`}
        </p>
        <p className="mt-1 text-sm text-stone-600">
          You earned <span className="font-bold text-[#E0479E]">{earned} points</span>. You now have {shown.total} in total.
        </p>
        <p className="mt-3 text-xs leading-relaxed text-stone-500">
          {lastDay
            ? "That's every day done! We'll share the winners on 26th December."
            : `Tomorrow's task opens at midnight. We'll remind you in the morning.`}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setShown(null)}
            className="rounded-full bg-[#FE6CC5] py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#E02885]"
          >
            Lovely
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
