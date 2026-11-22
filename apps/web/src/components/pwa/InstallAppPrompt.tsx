'use client';

import React, { useEffect, useState } from 'react';
import { X, Share, Plus, MoreVertical } from 'lucide-react';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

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
type Browser = 'safari' | 'chrome' | 'firefox' | 'edge' | 'samsung' | 'other';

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

/** The steps differ a little between Safari, Chrome, Firefox and Samsung Internet. */
function detectBrowser(): Browser {
  const ua = navigator.userAgent;
  if (/SamsungBrowser/i.test(ua)) return 'samsung';
  if (/EdgiOS|Edg\//i.test(ua)) return 'edge';
  if (/CriOS|Chrome|Chromium/i.test(ua)) return 'chrome';
  if (/FxiOS|Firefox/i.test(ua)) return 'firefox';
  if (/Safari/i.test(ua)) return 'safari';
  return 'other';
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
  const [browser, setBrowser] = useState<Browser>('other');
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    // Register the service worker (needed for Android installs)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    setPlatform(detectPlatform());
    setBrowser(detectBrowser());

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

  useBodyScrollLock(open);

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
                {welcome ? 'Welcome to Ease & Bloom' : 'Add to your home screen'}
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

        {deferred ? null : <InstallSteps platform={platform} browser={browser} />}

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

function InstallSteps({ platform, browser }: { platform: Platform; browser: Browser }) {
  // Every step list ends with this quiet reassurance.
  const footer = (
    <p className="pt-1 text-[11px] leading-relaxed text-stone-400">
      Once it&apos;s added, Ease &amp; Bloom opens full-screen from your home screen like any other app.
      Can&apos;t see the option? Make sure you&apos;re on <b>easeandbloom.org</b> in a normal browser (not
      inside Instagram, Facebook or TikTok).
    </p>
  );

  if (typeof navigator !== 'undefined' && inAppBrowser()) {
    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          <Step n={1}>
            Tap the <Pill>•••</Pill> menu at the top or bottom of this screen.
          </Step>
          <Step n={2}>
            Choose <b>Open in browser</b> (Safari or Chrome).
          </Step>
          <Step n={3}>
            Once the page opens in your browser, tap the Share or menu button and choose{' '}
            <b>Add to Home Screen</b>.
          </Step>
        </ol>
        {footer}
      </div>
    );
  }

  if (platform === 'ios' && browser === 'chrome') {
    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          <Step n={1}>
            In Chrome, tap the <b>Share</b> button <Pill><Share className="w-3.5 h-3.5" /></Pill> in the
            address bar at the top.
          </Step>
          <Step n={2}>
            Scroll down and tap <Pill><Plus className="w-3.5 h-3.5" /> Add to Home Screen</Pill>.
          </Step>
          <Step n={3}>
            Give it a name (or keep <b>Ease &amp; Bloom</b>) and tap <b>Add</b>.
          </Step>
        </ol>
        <p className="rounded-2xl bg-[#FFF9FC] border border-[#FCE7F3] px-3 py-2 text-[11px] leading-relaxed text-[#5B103F]">
          Tip: on iPhone, Safari gives the smoothest app experience. If Chrome doesn&apos;t show the
          option, open <b>easeandbloom.org</b> in Safari and repeat these steps.
        </p>
        {footer}
      </div>
    );
  }

  if (platform === 'ios' && browser === 'firefox') {
    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          <Step n={1}>
            Tap the <b>menu</b> <Pill>•••</Pill> at the bottom right, then <b>Share</b>.
          </Step>
          <Step n={2}>
            Tap <Pill><Plus className="w-3.5 h-3.5" /> Add to Home Screen</Pill>.
          </Step>
          <Step n={3}>
            Tap <b>Add</b>. Ease &amp; Bloom will appear on your home screen.
          </Step>
        </ol>
        <p className="rounded-2xl bg-[#FFF9FC] border border-[#FCE7F3] px-3 py-2 text-[11px] leading-relaxed text-[#5B103F]">
          Tip: on iPhone, Safari gives the smoothest app experience. If this option isn&apos;t shown,
          open <b>easeandbloom.org</b> in Safari and use Share → Add to Home Screen.
        </p>
        {footer}
      </div>
    );
  }

  if (platform === 'ios') {
    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          <Step n={1}>
            Tap the <b>Share</b> button <Pill><Share className="w-3.5 h-3.5" /></Pill> at the bottom
            of the screen (top right on iPad).
          </Step>
          <Step n={2}>
            Scroll down the share menu and tap{' '}
            <Pill><Plus className="w-3.5 h-3.5" /> Add to Home Screen</Pill>.
          </Step>
          <Step n={3}>
            Tap <b>Add</b> in the top right. Ease &amp; Bloom will appear on your home screen.
          </Step>
        </ol>
        {footer}
      </div>
    );
  }

  if (platform === 'android' && browser === 'samsung') {
    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          <Step n={1}>
            Tap the <b>menu</b> <Pill>≡</Pill> at the bottom right of Samsung Internet.
          </Step>
          <Step n={2}>
            Tap <b>Add page to</b>, then <b>Home screen</b>.
          </Step>
          <Step n={3}>
            Tap <b>Add</b>. Ease &amp; Bloom will appear on your home screen.
          </Step>
        </ol>
        {footer}
      </div>
    );
  }

  if (platform === 'android' && browser === 'firefox') {
    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          <Step n={1}>
            Tap the <b>menu</b> <Pill><MoreVertical className="w-3.5 h-3.5" /></Pill> at the top right.
          </Step>
          <Step n={2}>
            Tap <Pill>Add to Home screen</Pill>.
          </Step>
          <Step n={3}>
            Tap <b>Add</b>. Ease &amp; Bloom will appear on your home screen.
          </Step>
        </ol>
        {footer}
      </div>
    );
  }

  if (platform === 'android') {
    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          <Step n={1}>
            Tap the <b>menu</b> <Pill><MoreVertical className="w-3.5 h-3.5" /></Pill> at the top right
            of Chrome.
          </Step>
          <Step n={2}>
            Tap <Pill>Install app</Pill> (on some phones it says{' '}
            <Pill>Add to Home screen</Pill>).
          </Step>
          <Step n={3}>
            Tap <b>Install</b> or <b>Add</b>. Ease &amp; Bloom will appear on your home screen.
          </Step>
        </ol>
        {footer}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ol className="space-y-3">
        <Step n={1}>
          Open <b>easeandbloom.org</b> on your phone (iPhone or Android).
        </Step>
        <Step n={2}>
          <b>iPhone:</b> tap Share <Pill><Share className="w-3.5 h-3.5" /></Pill> then{' '}
          <b>Add to Home Screen</b>.
        </Step>
        <Step n={3}>
          <b>Android:</b> tap the menu <Pill><MoreVertical className="w-3.5 h-3.5" /></Pill> then{' '}
          <b>Install app</b> or <b>Add to Home screen</b>.
        </Step>
        <Step n={4}>
          Tap <b>Add</b> to finish. On a computer, look for the install icon in your browser&apos;s
          address bar, or simply bookmark the page.
        </Step>
      </ol>
      {footer}
    </div>
  );
}
