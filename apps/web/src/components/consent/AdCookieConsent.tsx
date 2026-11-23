'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '../../lib/auth-store';
import {
  PIXEL_PAGES,
  CONSENT_CHANGED_EVENT,
  getAdConsent,
  setAdConsent,
  loadPixel,
  trackPageView,
  revokePixel,
  AdConsent,
} from '../../lib/meta-pixel';

/**
 * Cookie banner for the Meta Pixel, shown only to signed-out visitors on the
 * welcome, sign-up and login pages. Nothing loads until she taps "Allow",
 * and the pixel is switched off as soon as she signs in.
 */
export function AdCookieConsent() {
  const pathname = usePathname() || '/';
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [consent, setConsent] = useState<AdConsent>(null);
  const [ready, setReady] = useState(false);

  // Read the saved choice after load, so server and phone agree on first render
  useEffect(() => {
    setConsent(getAdConsent());
    setReady(true);
    const onChange = () => setConsent(getAdConsent());
    window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
  }, []);

  const onPixelPage = PIXEL_PAGES.includes(pathname);
  const allowedHere = ready && !isAuthenticated && onPixelPage;

  useEffect(() => {
    if (!ready) return;
    if (isAuthenticated || consent !== 'granted' || !onPixelPage) {
      // Signed in, said no, or inside the app: send nothing
      revokePixel();
      return;
    }
    loadPixel();
    trackPageView();
  }, [ready, isAuthenticated, consent, onPixelPage, pathname]);

  if (!allowedHere || consent !== null) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-3 sm:left-auto sm:right-4 sm:bottom-4 sm:max-w-sm z-[80] bg-white rounded-3xl border border-[#EBE5DF] shadow-xl p-4 space-y-3"
    >
      <div>
        <p className="text-sm font-bold text-[#2C2623]">Help us reach more women? 🌸</p>
        <p className="text-[12px] text-stone-600 mt-1 leading-relaxed">
          With your OK, we use a Meta (Facebook) cookie on these welcome and sign-up pages to see which of our adverts
          bring people here. It never runs inside the app once you&apos;re signed in, and never sees your posts,
          messages or health topics.{' '}
          <Link href="/privacy#section-12" className="font-semibold text-[#5B103F] underline">
            Learn more
          </Link>
        </p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setAdConsent('denied')}
          className="flex-1 py-2.5 rounded-full border border-[#EBE5DF] bg-white text-[#2C2623] text-xs font-bold hover:bg-[#FAF7F5]"
        >
          No thanks
        </button>
        <button
          type="button"
          onClick={() => setAdConsent('granted')}
          className="flex-1 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold"
        >
          Allow
        </button>
      </div>
    </div>
  );
}
