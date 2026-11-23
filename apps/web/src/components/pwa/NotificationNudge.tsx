'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Bell, X } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { getPushState, enablePush, PushState } from '../../lib/push';
import { showInstallInstructions } from './InstallAppPrompt';
import { toast } from '../ui/Toast';

const KEY = 'eb_notification_nudge';
const DAY = 24 * 60 * 60 * 1000;
/** Never in her first couple of days */
const WAIT_AFTER_FIRST_VISIT = 2 * DAY;
/** At most once a fortnight */
const MIN_GAP = 14 * DAY;
/** And never more than this many times in total */
const MAX_TIMES = 4;
/** Only on some eligible visits, so it feels occasional rather than scheduled */
const CHANCE = 0.35;
const DELAY_MS = 20_000;

interface NudgeState {
  firstSeenAt: number;
  lastShownAt: number;
  timesShown: number;
  stopped?: boolean;
}

function readState(): NudgeState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fall through to a fresh state
  }
  const fresh = { firstSeenAt: Date.now(), lastShownAt: 0, timesShown: 0 };
  window.localStorage.setItem(KEY, JSON.stringify(fresh));
  return fresh;
}

function writeState(s: NudgeState) {
  window.localStorage.setItem(KEY, JSON.stringify(s));
}

/**
 * A gentle, rare reminder (like Snapchat's) to turn on notifications, or on
 * iPhone to add the app to the Home Screen first. It never shows in the first
 * two days, at most once every two weeks, at most four times, and can be
 * switched off for good.
 */
export function NotificationNudge() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const pathname = usePathname() || '/';
  const [mode, setMode] = useState<'notifications' | 'install' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || pathname.startsWith('/admin')) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const s = readState();
      const now = Date.now();
      if (s.stopped || s.timesShown >= MAX_TIMES) return;
      if (now - s.firstSeenAt < WAIT_AFTER_FIRST_VISIT) return;
      if (now - s.lastShownAt < MIN_GAP) return;
      if (Math.random() > CHANCE) return;

      let state: PushState;
      try {
        state = await getPushState();
      } catch {
        return;
      }
      const next = state === 'off' ? 'notifications' : state === 'needs-install' ? 'install' : null;
      if (!next || cancelled) return;
      writeState({ ...s, lastShownAt: now, timesShown: s.timesShown + 1 });
      setMode(next);
    }, DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // Only re-check on sign-in; page changes shouldn't restart the timer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  if (!mode) return null;

  const close = () => setMode(null);
  const stopForGood = () => {
    writeState({ ...readState(), stopped: true });
    close();
  };

  const accept = async () => {
    if (mode === 'install') {
      showInstallInstructions();
      close();
      return;
    }
    setBusy(true);
    try {
      const result = await enablePush();
      if (result === 'on') toast('Notifications are on. We’ll only nudge you for things that matter.', 'success');
      close();
    } catch {
      toast('Could not turn on notifications. You can try again in Settings.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Turn on notifications"
      className="fixed inset-x-3 bottom-20 lg:bottom-4 sm:left-auto sm:right-4 sm:max-w-sm z-[75] bg-white rounded-3xl border border-[#EBE5DF] shadow-xl p-4"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Close"
        className="absolute top-3 right-3 p-1 text-stone-400 hover:text-stone-700"
      >
        <X className="w-4 h-4" />
      </button>
      <div className="flex items-start gap-3 pr-5">
        <div className="w-10 h-10 rounded-full bg-[#FFF0F7] text-[#FE6CC5] flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm font-bold text-[#2C2623]">Don’t miss your sisters 🌸</p>
          <p className="text-[12px] text-stone-600 mt-0.5 leading-relaxed">
            {mode === 'install'
              ? 'Add Ease & Bloom to your Home Screen to get a gentle alert when someone messages or replies to you.'
              : 'Get a gentle alert and a pink dot on the app when someone messages or replies to you. No spam, and never during your quiet hours.'}
          </p>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <button
          type="button"
          onClick={close}
          className="flex-1 py-2.5 rounded-full border border-[#EBE5DF] text-xs font-bold text-[#2C2623] hover:bg-[#FAF7F5]"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={accept}
          disabled={busy}
          className="flex-1 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold disabled:opacity-60"
        >
          {mode === 'install' ? 'Show me how' : busy ? 'Turning on…' : 'Turn on'}
        </button>
      </div>
      <button
        type="button"
        onClick={stopForGood}
        className="block mx-auto mt-2 text-[11px] text-stone-400 hover:text-stone-600 underline"
      >
        Don’t ask again
      </button>
    </div>
  );
}
