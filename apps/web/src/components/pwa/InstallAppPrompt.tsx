'use client';

import React, { useEffect, useState } from 'react';
import { X, Share, Plus, MoreVertical } from 'lucide-react';

/** Fire this from anywhere to show the add-to-home-screen sheet. */
export const SHOW_INSTALL_EVENT = 'eb:show-install';
export const showInstallInstructions = (opts: { welcome?: boolean } = {}) =>
  window.dispatchEvent(new CustomEvent(SHOW_INSTALL_EVENT, { detail: opts }));

/** Right after sign-up: welcome her and offer the home screen (phones only, if not already added). */
export const showWelcomeInstall = () => {
  if (isInstalled() || detectPlatform() === 'other') return;
  // Let the sign-up window close first
  setTimeout(() => showInstallInstructions({ welcome: true }), 400);
};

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
 * The "Add to your home screen" sheet. It opens in two places:
 *  - right after sign-up (welcome version, phones only), and
 *  - from Settings > App, any time.
 * On Android/Chrome the Add button opens the phone's own install box;
 * on iPhone/iPad (no install box) it shows the Share > Add to Home Screen steps.
 */
export function InstallAppPrompt() {
  const [platform, setPlatform] = useState<Platform>('other');
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    // Register the service worker (needed for Android installs)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    setPlatform(detectPlatform());

    // Keep Android's install box for when she taps Add (don't show Chrome's own mini-bar)
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setOpen(false);
      setDeferred(null);
    };
    const onShow = (e: Event) => {
      setWelcome(Boolean((e as CustomEvent).detail?.welcome));
      setOpen(true);
    };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener(SHOW_INSTALL_EVENT, onShow);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener(SHOW_INSTALL_EVENT, onShow);
    };
  }, []);

  const installNow = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice.catch(() => null);
    setDeferred(null);
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-2xl animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/apple-touch-icon.png" alt="" className="w-12 h-12 rounded-2xl border border-[#F3EFEA]" />
            <div>
              <p className="text-base font-bold text-[#2C2623] leading-snug">
                {welcome ? 'Welcome to Ease & Bloom 🌸' : 'Add to your home screen'}
              </p>
              <p className="text-xs text-stone-500 leading-snug">
                {welcome
                  ? 'Add the app to your home screen so it’s always one tap away.'
                  : 'Open Ease & Bloom like an app, in one tap.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 text-stone-400 hover:text-stone-700 shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {deferred ? null : <InstallSteps platform={platform} />}

        <div className="space-y-2">
          {deferred ? (
            <button
              type="button"
              onClick={installNow}
              className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
            >
              Add to Home Screen
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
            >
              Got it
            </button>
          )}
          {welcome && (
            <>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-full py-2 rounded-full text-stone-500 hover:text-stone-700 text-xs font-semibold transition-colors"
              >
                Maybe later
              </button>
              <p className="text-[11px] text-stone-400 text-center">You can find this anytime in Settings.</p>
            </>
          )}
        </div>
      </div>
    </div>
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
