'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { apiRequest } from './api';
import { useAuthStore } from './auth-store';
import { useRefreshOnReturn } from './useRefreshOnReturn';

/** Fired by the messages page after she opens a chat, so the dot clears straight away. */
export const MESSAGES_READ_EVENT = 'eb:messages-read';

export function notifyMessagesRead() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(MESSAGES_READ_EVENT));
}

/**
 * How many chats have messages she hasn't opened yet. Drives the pink dot on
 * "Messages" in the navigation; it disappears once every chat has been opened.
 */
export function useUnreadMessages() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const pathname = usePathname();
  const [unreadChats, setUnreadChats] = useState(0);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadChats(0);
      return;
    }
    try {
      const res = await apiRequest<{ unreadChats: number }>('/dms/unread');
      setUnreadChats(res?.unreadChats || 0);
    } catch {
      // Keep the last known state if the check fails
    }
  }, [isAuthenticated]);

  // On sign-in, when moving between pages, and gently while the app is open
  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);
  useRefreshOnReturn(refresh, { intervalMs: 45_000, enabled: isAuthenticated });

  useEffect(() => {
    const onRead = () => void refresh();
    window.addEventListener(MESSAGES_READ_EVENT, onRead);
    return () => window.removeEventListener(MESSAGES_READ_EVENT, onRead);
  }, [refresh]);

  return unreadChats;
}
