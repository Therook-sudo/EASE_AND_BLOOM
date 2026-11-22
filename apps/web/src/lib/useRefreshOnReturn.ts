'use client';

import { useEffect, useRef } from 'react';

interface Options {
  /** Poll gently while the app is visible, e.g. 20_000 for a live feed. */
  intervalMs?: number;
  enabled?: boolean;
}

/**
 * Refresh when she comes back to the app.
 *
 * iPhone home-screen apps are not reloaded when reopened; they are resumed
 * from memory. That is why replies and community posts looked frozen until a
 * manual pull-to-refresh. We refresh on `visibilitychange`, `focus` and the
 * Safari back-forward cache (`pageshow`), and optionally poll while visible.
 */
export function useRefreshOnReturn(
  refresh: () => void | Promise<void>,
  { intervalMs, enabled = true }: Options = {},
) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let lastRun = 0;
    const run = () => {
      // visibilitychange + focus often fire together; only refresh once
      const now = Date.now();
      if (now - lastRun < 800) return;
      lastRun = now;
      void refreshRef.current();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') run();
    };
    // `persisted` is true only when Safari restored the page from bfcache
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) run();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', run);
    window.addEventListener('pageshow', onPageShow);

    let timer: ReturnType<typeof setInterval> | undefined;
    if (intervalMs && intervalMs > 0) {
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') run();
      }, intervalMs);
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', run);
      window.removeEventListener('pageshow', onPageShow);
      if (timer) clearInterval(timer);
    };
  }, [enabled, intervalMs]);
}
