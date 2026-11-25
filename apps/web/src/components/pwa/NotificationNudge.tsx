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
/** If she only closes it (X), ask again the next day, not every time she opens the app */
const AFTER_CLOSE = DAY;
/** Give her a moment to land before asking */
const DELAY_MS = 6_000;

interface NudgeState {
  lastShownAt: number;
  /** She tapped "Don't allow": never ask again on this device */
  stopped?: boolean;
}

function readState(): NudgeState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return { lastShownAt: 0, ...JSON.parse(raw) };
  } catch {
    // fall through to a fresh state
  }
  return { lastShownAt: 0 };
}

function writeState(s: NudgeState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // private mode: nothing to remember
  }
}

/**
 * Asks members who haven't turned on notifications whether they'd like to
 * (on iPhone, to add the app to the Home Screen first, since that's the only
 * way alerts work there). "Allow" turns them on; "Don't allow" means we never
 * ask again. Closing it with the X asks again the next day.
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
      if (s.stopped) return;
      if (Date.now() - s.lastShownAt < AFTER_CLOSE) return;

      let state: PushState;
      try {
        state = await getPushState();
      } catch {
        return;
      }
      const next = state === 'off' ? 'notifications' : state === 'needs-install' ? 'install' : null;
      if (!next || cancelled) return;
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

  const close = () => {
    writeState({ ...readState(), lastShownAt: Date.now() });
    setMode(null);
  };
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
      // Said no in the phone's own prompt: the phone won't ask again, so neither do we
      if (result === 'blocked') writeState({ ...readState(), stopped: true });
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
          <p className="text-sm font-bold text-[#2C2623]">Turn on notifications? 🌸</p>
          <p className="text-[12px] text-stone-600 mt-0.5 leading-relaxed">
            {mode === 'install'
              ? 'Add Ease & Bloom to your Home Screen to get a gentle alert when someone messages or replies to you.'
              : 'Get an alert on your screen when someone messages you or replies to your post. No spam, and never during your quiet hours.'}
          </p>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <button
          type="button"
          onClick={stopForGood}
          className="flex-1 py-2.5 rounded-full border border-[#EBE5DF] text-xs font-bold text-[#2C2623] hover:bg-[#FAF7F5]"
        >
          Don’t allow
        </button>
        <button
          type="button"
          onClick={accept}
          disabled={busy}
          className="flex-1 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold disabled:opacity-60"
        >
          {mode === 'install' ? 'Show me how' : busy ? 'Turning on…' : 'Allow'}
        </button>
      </div>
    </div>
  );
}
