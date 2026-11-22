'use client';

import { useCallback, useEffect } from 'react';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import {
  NOTIFICATIONS_CHANGED_EVENT,
  syncAppBadge,
} from '../../lib/app-badge';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';

/**
 * Keeps the number on the home-screen app icon in step with unread
 * notifications: a small badge appears when something new arrives and clears
 * once everything is read.
 *
 * Note: while the PWA is closed the icon cannot change. True background push
 * needs Web Push subscriptions, which this app does not have yet — this keeps
 * the badge accurate whenever the app is running or resumed.
 */
export function AppBadgeSync() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      await syncAppBadge(0);
      return;
    }
    try {
      const res = await apiRequest<{ unreadCount?: number }>('/notifications');
      await syncAppBadge(res?.unreadCount || 0);
    } catch {
      // Offline or a brief server hiccup: keep the last known badge
    }
  }, [isAuthenticated]);

  // Check on sign-in, when she returns to the app, and gently every minute
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useRefreshOnReturn(refresh, { intervalMs: 60_000 });

  // The drawer fires this the moment something is marked read
  useEffect(() => {
    const onChange = () => void refresh();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onChange);
  }, [refresh]);

  useEffect(() => {
    const onInstalled = () => void refresh();
    window.addEventListener('appinstalled', onInstalled);
    return () => window.removeEventListener('appinstalled', onInstalled);
  }, [refresh]);

  return null;
}
