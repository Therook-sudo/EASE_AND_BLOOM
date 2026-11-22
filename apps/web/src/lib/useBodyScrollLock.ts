'use client';

import { useEffect } from 'react';

let lockCount = 0;
let saved: {
  scrollY: number;
  overflow: string;
  position: string;
  top: string;
  width: string;
  paddingRight: string;
} | null = null;

/**
 * Freezes the page behind a modal.
 *
 * On phones (especially iOS) `overflow: hidden` alone still lets the feed
 * underneath move while you scroll a sheet. Fixing the body in place and
 * restoring the scroll position afterwards is the reliable way to stop that.
 * A counter makes nested modals safe: the page unlocks only after the last one.
 */
export function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;

    const body = document.body;
    if (lockCount === 0) {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const scrollbar = window.innerWidth - document.documentElement.clientWidth;
      saved = {
        scrollY,
        overflow: body.style.overflow,
        position: body.style.position,
        top: body.style.top,
        width: body.style.width,
        paddingRight: body.style.paddingRight,
      };
      body.style.overflow = 'hidden';
      body.style.position = 'fixed';
      body.style.top = `-${scrollY}px`;
      body.style.width = '100%';
      if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0 && saved) {
        body.style.overflow = saved.overflow;
        body.style.position = saved.position;
        body.style.top = saved.top;
        body.style.width = saved.width;
        body.style.paddingRight = saved.paddingRight;
        window.scrollTo(0, saved.scrollY);
        saved = null;
      }
    };
  }, [active]);
}
