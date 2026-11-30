'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { X, Bell, Heart, MessageCircle, Sparkles, CheckCheck, Clock, UserPlus, AtSign, Trophy } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { timeAgo } from '../../lib/time';
import { notifyNotificationsChanged } from '../../lib/app-badge';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { BunnyLoader } from '../ui/BunnyLoader';

interface NotificationItem {
  id: string;
  type: 'urgent' | 'batch';
  title: string;
  body?: string;
  actorCount: number;
  isRead: boolean;
  heldByQuietHours: boolean;
  createdAt: string;
  entityType: string;
  entityId: string;
  eventType?: string;
  /** Where tapping it goes (follow requests open Requests, follows open her profile) */
  href?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Wired to GET /notifications (gentle, quiet-hours-aware feed from the API)
 * and POST /notifications/mark-read. DMs render individually as urgent
 * pings; likes/replies/notes arrive batched with quiet-hours badges.
 */
export function NotificationDrawer({ isOpen, onClose }: Props) {
  const { isAuthenticated } = useAuthStore();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const loadedOnceRef = useRef(false);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isAuthenticated]);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: NotificationItem[]; unreadCount: number }>(
        '/notifications'
      );
      setItems(res.items || []);
      setUnreadCount(res.unreadCount || 0);
      loadedOnceRef.current = true;
    } catch {
      setItems([]);
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await apiRequest('/notifications/mark-read', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      notifyNotificationsChanged();
    } catch {
      // silent — marking read is non-critical
    } finally {
      setMarkingAll(false);
    }
  };

  const iconFor = (item: NotificationItem) => {
    if (item.entityType === 'challenge') {
      return <Trophy className="w-4 h-4 text-[#FE6CC5]" />;
    }
    if (item.eventType === 'mention') {
      return <AtSign className="w-4 h-4 text-[#FE6CC5]" />;
    }
    if (item.eventType?.startsWith('follow_') || item.eventType === 'connect_request') {
      return <UserPlus className="w-4 h-4 text-[#FE6CC5]" />;
    }
    if (item.entityType === 'direct_message') {
      return <MessageCircle className="w-4 h-4 text-[#FE6CC5]" />;
    }
    if (item.entityType === 'community_note') {
      return <Sparkles className="w-4 h-4 text-amber-500" />;
    }
    return <Heart className="w-4 h-4 text-[#FE6CC5]" />;
  };

  /** Mark one item read and close the drawer before navigating. */
  const openItem = (item: NotificationItem) => {
    if (!item.isRead && item.type === 'urgent') {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      apiRequest('/notifications/mark-read', {
        method: 'POST',
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
      notifyNotificationsChanged();
    }
    onClose();
  };

  if (!isOpen) return null;

  const hasUnread = unreadCount > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end sm:p-4 bg-black/30 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full sm:max-w-sm h-full sm:h-auto sm:max-h-[85vh] bg-white sm:rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#F0ECE7]">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-[#FAF5F0] flex items-center justify-center text-stone-700">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#2C2623]">Notifications</h2>
              <p className="text-[10px] text-stone-400">
                {hasUnread ? `${unreadCount} gentle update${unreadCount === 1 ? '' : 's'}` : 'Your gentle updates'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-100 transition-colors"
            aria-label="Close notifications"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List / Empty State */}
        <div className="flex-1 overflow-y-auto p-3">
          {loading && !loadedOnceRef.current ? (
            <BunnyLoader label="Bunny is fetching your updates…" />
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center">
              <div className="space-y-3 py-12 px-4">
                <div className="w-12 h-12 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] mx-auto">
                  🔔
                </div>
                <div>
                  <h3 className="font-serif text-sm font-bold text-[#2C2623]">
                    All caught up for today
                  </h3>
                  <p className="text-xs text-stone-500 max-w-[240px] mx-auto mt-1 leading-relaxed">
                    When sisters ask to follow you or reply to your posts, you'll see it here.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full divide-y divide-[#F7F4F0]">
              {items.map((n) => (
                <NotificationRow
                  key={n.id}
                  href={n.href}
                  onOpen={() => openItem(n)}
                  className={`flex items-start space-x-2.5 p-3 rounded-2xl transition-colors ${
                    n.isRead ? '' : 'bg-[#FFF0F7]/60'
                  } ${n.href ? 'hover:bg-[#FAF7F5] cursor-pointer' : ''}`}
                >
                  <div className="w-8 h-8 rounded-full bg-white border border-[#EBE5DF] flex items-center justify-center shrink-0 mt-0.5">
                    {iconFor(n)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#2C2623] leading-snug">{n.title}</p>
                    {n.body && (
                      <p className="text-[11px] text-stone-500 leading-snug">{n.body}</p>
                    )}
                    <div className="flex items-center space-x-2 pt-0.5">
                      <span className="text-[10px] text-stone-400">{timeAgo(n.createdAt)}</span>
                      {n.heldByQuietHours && !n.isRead && (
                        <span className="flex items-center space-x-0.5 text-[10px] text-stone-400">
                          <Clock className="w-3 h-3" />
                          held overnight
                        </span>
                      )}
                      {n.type === 'batch' && n.actorCount > 1 && (
                        <span className="text-[10px] text-stone-400">
                          {n.actorCount} updates
                        </span>
                      )}
                    </div>
                  </div>
                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-[#FE6CC5] shrink-0 mt-2" />
                  )}
                </NotificationRow>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#F0ECE7] bg-[#FAF7F5] flex items-center justify-center">
          {items.length > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              disabled={markingAll || !hasUnread}
              className="flex items-center space-x-1.5 text-[11px] text-stone-500 font-medium hover:text-[#5B103F] transition-colors disabled:opacity-50"
            >
              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>{markingAll ? 'Marking…' : hasUnread ? 'Mark all as read' : 'All caught up'}</span>
            </button>
          ) : (
            <span className="flex items-center space-x-1.5 text-[11px] text-stone-500 font-medium">
              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>All caught up</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** A notification row: a link when it has somewhere to go, plain otherwise. */
function NotificationRow({
  href,
  onOpen,
  className,
  children,
}: {
  href?: string;
  onOpen: () => void;
  className: string;
  children: React.ReactNode;
}) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link href={href} onClick={onOpen} className={className}>
      {children}
    </Link>
  );
}
