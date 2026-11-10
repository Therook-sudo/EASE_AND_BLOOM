'use client';

import React, { useEffect, useState } from 'react';
import { X, Share, Plus, MoreVertical } from 'lucide-react';

/** Fire this from anywhere (e.g. a menu button) to show the add-to-home-screen steps. */
export const SHOW_INSTALL_EVENT = 'eb:show-install';
export const showInstallInstructions = () => window.dispatchEvent(new Event(SHOW_INSTALL_EVENT));

const DISMISS_KEY = 'eb_install_dismissed_at';
const DISMISS_DAYS = 14;

type Platform = 'ios' | 'android' | 'other';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Already opened from the home screen? */
export function isInstalled() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  );
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || iPadOS) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'other';
}

/** Instagram, Facebook, TikTok etc. open links in their own browser, which can't add to the home screen */
function inAppBrowser() {
  return /FBAN|FBAV|Instagram|TikTok|Line\/|Snapchat|Twitter/i.test(navigator.userAgent);
}

/**
 * "Add Ease & Bloom to your home screen"
 *  - Android / Chrome: a banner whose Add button opens the phone's own install prompt.
 *  - iPhone / iPad: Apple has no prompt, so the banner opens simple steps (Share → Add to Home Screen).
 * Hidden once installed, and for two weeks after "Not now".
 */
export function InstallAppPrompt() {
  const [platform, setPlatform] = useState<Platform>('other');
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    // Register the service worker (needed for Android installs)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    if (isInstalled()) return;

    const p = detectPlatform();
    setPlatform(p);

    let dismissedRecently = false;
    try {
      const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
      dismissedRecently = Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
    } catch {
      // Storage blocked: just show it
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallPromptEvent);
      if (!dismissedRecently) setShowBanner(true);
    };
    const onInstalled = () => {
      setShowBanner(false);
      setShowSteps(false);
      setDeferred(null);
    };
    const onShowSteps = () => setShowSteps(true);

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener(SHOW_INSTALL_EVENT, onShowSteps);

    // iPhones never get an install prompt, so offer the steps after a moment
    const timer =
      p === 'ios' && !dismissedRecently ? setTimeout(() => setShowBanner(true), 4000) : undefined;

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener(SHOW_INSTALL_EVENT, onShowSteps);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const notNow = () => {
    setShowBanner(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  const add = async () => {
    if (deferred) {
      setShowBanner(false);
      await deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      if (choice?.outcome !== 'accepted') notNow();
      setDeferred(null);
      return;
    }
    setShowBanner(false);
    setShowSteps(true);
  };

  /** Called from the menu button: use the phone's prompt when there is one */
  useEffect(() => {
    if (showSteps && deferred) {
      setShowSteps(false);
      add();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSteps]);

  return (
    <>
      {showBanner && !showSteps && (
        <div className="fixed left-3 right-3 bottom-20 lg:bottom-6 lg:left-auto lg:right-6 lg:w-96 z-[60] animate-in slide-in-from-bottom duration-300">
          <div className="bg-white border border-[#EBE5DF] rounded-3xl shadow-xl p-4 flex items-center gap-3">
            <img src="/apple-touch-icon.png" alt="" className="w-12 h-12 rounded-2xl border border-[#F3EFEA] shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#2C2623] leading-snug">Add Ease & Bloom to your home screen</p>
              <p className="text-[11px] text-stone-500 leading-snug pt-0.5">Open it like an app, in one tap.</p>
            </div>
            <div className="flex flex-col gap-1.5 shrink-0">
              <button
                type="button"
                onClick={add}
                className="px-4 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold transition-colors"
              >
                Add
              </button>
              <button
                type="button"
                onClick={notNow}
                className="px-4 py-1 rounded-full text-stone-400 hover:text-stone-600 text-[11px] font-semibold transition-colors"
              >
                Not now
              </button>
            </div>
          </div>
        </div>
      )}

      {showSteps && !deferred && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setShowSteps(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-2xl animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img src="/apple-touch-icon.png" alt="" className="w-12 h-12 rounded-2xl border border-[#F3EFEA]" />
                <div>
                  <p className="text-base font-bold text-[#2C2623]">Add to your home screen</p>
                  <p className="text-xs text-stone-500">Takes a few seconds</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSteps(false)}
                className="p-1 text-stone-400 hover:text-stone-700"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <InstallSteps platform={platform} />

            <button
              type="button"
              onClick={() => setShowSteps(false)}
              className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="w-6 h-6 rounded-full bg-[#FFF0F7] text-[#E0399B] text-xs font-bold flex items-center justify-center shrink-0">
        {n}
      </span>
      <span className="text-sm text-[#2C2623] leading-snug pt-0.5">{children}</span>
    </li>
  );
}

const Pill = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F3EFEA] text-[#2C2623] text-xs font-semibold align-middle">
    {children}
  </span>
);

function InstallSteps({ platform }: { platform: Platform }) {
  if (typeof navigator !== 'undefined' && inAppBrowser()) {
    return (
      <ol className="space-y-3">
        <Step n={1}>
          Tap the <Pill>•••</Pill> menu and choose <b>Open in browser</b> (Safari or Chrome).
        </Step>
        <Step n={2}>Then follow the steps there to add Ease & Bloom to your home screen.</Step>
      </ol>
    );
  }
  if (platform === 'ios') {
    return (
      <ol className="space-y-3">
        <Step n={1}>
          Tap the Share button <Pill><Share className="w-3.5 h-3.5" /></Pill> at the bottom of Safari (top right on iPad).
        </Step>
        <Step n={2}>
          Scroll down and tap <Pill><Plus className="w-3.5 h-3.5" /> Add to Home Screen</Pill>.
        </Step>
        <Step n={3}>
          Tap <b>Add</b>. Ease & Bloom will appear on your home screen.
        </Step>
      </ol>
    );
  }
  if (platform === 'android') {
    return (
      <ol className="space-y-3">
        <Step n={1}>
          Tap the menu <Pill><MoreVertical className="w-3.5 h-3.5" /></Pill> at the top right of your browser.
        </Step>
        <Step n={2}>
          Tap <Pill>Add to Home screen</Pill> or <Pill>Install app</Pill>.
        </Step>
        <Step n={3}>
          Tap <b>Add</b> or <b>Install</b>. Ease & Bloom will appear on your home screen.
        </Step>
      </ol>
    );
  }
  return (
    <ol className="space-y-3">
      <Step n={1}>Open easeandbloom.org on your phone.</Step>
      <Step n={2}>
        On iPhone: tap Share <Pill><Share className="w-3.5 h-3.5" /></Pill> then <b>Add to Home Screen</b>.
      </Step>
      <Step n={3}>
        On Android: tap the menu <Pill><MoreVertical className="w-3.5 h-3.5" /></Pill> then <b>Add to Home screen</b>.
      </Step>
    </ol>
  );
}
