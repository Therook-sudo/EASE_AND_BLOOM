'use client';

/**
 * Meta Pixel, used only to measure which adverts bring new members.
 *
 * Privacy rules (these match the privacy policy):
 * - It never loads unless the visitor taps "Allow" on the cookie banner.
 * - It only runs on the welcome, sign-up and login pages, and only while
 *   signed out. Once she is signed in, it is switched off.
 * - Automatic page views on in-app navigation and automatic scanning of
 *   buttons/forms are turned off, so it only ever sees what we send it:
 *   a page view on those pages and one "completed sign-up" event.
 */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1671417901375551';

const CONSENT_KEY = 'eb_ad_cookies_consent';
export const CONSENT_CHANGED_EVENT = 'eb:ad-consent-changed';

/** Pages where the pixel may run, for signed-out visitors only. */
export const PIXEL_PAGES = ['/', '/register', '/login'];

export type AdConsent = 'granted' | 'denied' | null;

export function getAdConsent(): AdConsent {
  if (typeof window === 'undefined') return null;
  const v = window.localStorage.getItem(CONSENT_KEY);
  return v === 'granted' || v === 'denied' ? v : null;
}

export function setAdConsent(value: AdConsent) {
  if (typeof window === 'undefined') return;
  if (value) window.localStorage.setItem(CONSENT_KEY, value);
  else window.localStorage.removeItem(CONSENT_KEY);
  if (value !== 'granted') revokePixel();
  window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
}

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Fbq;
  loaded: boolean;
  version: string;
  disablePushState?: boolean;
};

function fbq(): Fbq | undefined {
  return typeof window === 'undefined' ? undefined : ((window as any).fbq as Fbq | undefined);
}

/** Load the pixel (once). Only call after consent, on a pixel page, while signed out. */
export function loadPixel() {
  if (typeof window === 'undefined' || fbq()) {
    fbq()?.('consent', 'grant');
    return;
  }
  const w = window as any;
  const n = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue.push(args);
  } as Fbq;
  n.push = n;
  n.loaded = true;
  n.version = '2.0';
  n.queue = [];
  // No automatic page views when she moves around inside the app
  n.disablePushState = true;
  w.fbq = n;
  if (!w._fbq) w._fbq = n;

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);

  // No automatic scanning of buttons, forms or page content
  n('set', 'autoConfig', false, META_PIXEL_ID);
  n('init', META_PIXEL_ID);
  n('consent', 'grant');
}

export function trackPageView() {
  fbq()?.('track', 'PageView');
}

/** One event when someone finishes signing up. Nothing about who she is is sent. */
export function trackSignupCompleted() {
  if (getAdConsent() !== 'granted') return;
  fbq()?.('track', 'CompleteRegistration');
}

/** Stop the pixel sending anything (signed in, or consent withdrawn). */
export function revokePixel() {
  fbq()?.('consent', 'revoke');
}
