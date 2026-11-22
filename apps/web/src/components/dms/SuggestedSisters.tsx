'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, UserPlus, Clock, MessageCircle, Check } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { BunnyLoader } from '../ui/BunnyLoader';

export interface SuggestedSister {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string;
  followsYou: boolean;
  reason: string;
  /** none = can ask to follow; requested = waiting on her; incoming = she asked you; following = one way; connected = can message */
  connection: 'none' | 'requested' | 'incoming' | 'following' | 'connected';
  /** You can message her right now */
  canMessageNow: boolean;
}

interface SuggestedSistersProps {
  /** Open (or start) the chat with this sister */
  onOpenChat: (sister: SuggestedSister) => void;
  /** Called after a follow request changes, so the parent can refresh its lists */
  onRequestSent?: () => void;
}

/** Search + "Sisters you may want to follow" list for the new-message flows. */
export function SuggestedSisters({ onOpenChat, onRequestSent }: SuggestedSistersProps) {
  const [query, setQuery] = useState('');
  const [sisters, setSisters] = useState<SuggestedSister[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Debounced load: suggestions when empty, name search otherwise
  useEffect(() => {
    let cancelled = false;
    const q = query.trim();
    const timer = setTimeout(() => {
      setLoading(true);
      const params = q ? `?limit=20&q=${encodeURIComponent(q)}` : '?limit=6';
      apiRequest<SuggestedSister[]>(`/users/connections/suggestions${params}`)
        .then((data) => !cancelled && setSisters(Array.isArray(data) ? data : []))
        .catch(() => !cancelled && setSisters([]))
        .finally(() => !cancelled && setLoading(false));
    }, q ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const setConnection = (userId: string, connection: SuggestedSister['connection'], canMessageNow?: boolean) =>
    setSisters((prev) =>
      prev.map((s) =>
        s.userId === userId ? { ...s, connection, canMessageNow: canMessageNow ?? s.canMessageNow } : s,
      ),
    );

  /** Ask to follow her. She picks Accept or Not now. */
  const sendFollowRequest = async (sis: SuggestedSister) => {
    setBusyId(sis.userId);
    try {
      const res = await apiRequest<{ isMutual: boolean; isFollowing: boolean }>(`/users/${sis.userId}/follow`, {
        method: 'POST',
      });
      if (res.isMutual) {
        setConnection(sis.userId, 'connected', true);
        toast(`You and ${sis.displayName} are connected`, 'success');
      } else if (res.isFollowing) {
        setConnection(sis.userId, 'following');
      } else {
        setConnection(sis.userId, 'requested');
        toast(`Request sent to ${sis.displayName} You can message once she accepts.`, 'success');
      }
      onRequestSent?.();
    } catch (err: any) {
      toast(err.message || 'Could not send your request right now', 'error');
    } finally {
      setBusyId(null);
    }
  };

  /** She asked to follow me: accept, and we're connected */
  const acceptRequest = async (sis: SuggestedSister) => {
    setBusyId(sis.userId);
    try {
      await apiRequest(`/users/${sis.userId}/follow-request/accept`, { method: 'POST' });
      setConnection(sis.userId, 'connected', true);
      toast(`You and ${sis.displayName} are connected`, 'success');
      onRequestSent?.();
    } catch (err: any) {
      toast(err.message || 'Could not accept right now', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const actionFor = (sis: SuggestedSister) => {
    const base =
      'px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center space-x-1 shrink-0 transition-colors disabled:opacity-50';
    if (sis.connection === 'connected' || sis.canMessageNow) {
      return (
        <button
          type="button"
          onClick={() => onOpenChat(sis)}
          className={`${base} bg-[#FE6CC5] hover:bg-[#e855b0] text-white`}
        >
          <MessageCircle className="w-3 h-3" />
          <span>Message</span>
        </button>
      );
    }
    if (sis.connection === 'incoming') {
      return (
        <button
          type="button"
          disabled={busyId === sis.userId}
          onClick={() => acceptRequest(sis)}
          className={`${base} bg-[#FE6CC5] hover:bg-[#e855b0] text-white`}
        >
          <Check className="w-3 h-3" />
          <span>Accept</span>
        </button>
      );
    }
    if (sis.connection === 'requested' || sis.connection === 'following') {
      return (
        <span className={`${base} bg-[#FAF7F5] text-stone-500 border border-[#EBE5DF]`}>
          {sis.connection === 'requested' ? <Clock className="w-3 h-3" /> : <Check className="w-3 h-3" />}
          <span>{sis.connection === 'requested' ? 'Requested' : 'Following'}</span>
        </span>
      );
    }
    return (
      <button
        type="button"
        disabled={busyId === sis.userId}
        onClick={() => sendFollowRequest(sis)}
        className={`${base} bg-[#FFF0F7] text-[#5B103F] border border-[#FCE7F3] hover:bg-[#FCE7F3]`}
      >
        <UserPlus className="w-3 h-3" />
        <span>Follow</span>
      </button>
    );
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sisters by name or @username"
          className="w-full pl-9 pr-3 py-2 bg-[#FAF7F5] border border-[#EBE5DF] rounded-full text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
        />
      </div>

      {!query.trim() && sisters.length > 0 && (
        <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 px-1">
          Sisters you may want to follow
        </p>
      )}

      {loading && sisters.length === 0 ? (
        <BunnyLoader compact label="Bunny is finding sisters for you…" />
      ) : sisters.length === 0 ? (
        <p className="py-4 text-center text-[11px] text-stone-500 max-w-[240px] mx-auto leading-relaxed">
          {query.trim()
            ? 'No sisters match that name yet.'
            : "You've followed everyone we'd suggest right now. Search above to find someone."}
        </p>
      ) : (
        <div className="space-y-2">
          {sisters.map((sis) => (
            <div
              key={sis.userId}
              className="p-2.5 rounded-2xl border border-[#EBE5DF] bg-white flex items-center space-x-3"
            >
              <Link href={`/u/${sis.username}`} className="shrink-0">
                <div className="w-9 h-9 rounded-full bg-[#FFF0F7] overflow-hidden flex items-center justify-center text-xs font-bold text-[#FE6CC5] border border-[#EBE5DF]">
                  {sis.avatarUrl ? (
                    <img src={sis.avatarUrl} alt={sis.displayName} className="w-full h-full object-cover" />
                  ) : (
                    sis.displayName.charAt(0).toUpperCase()
                  )}
                </div>
              </Link>
              <Link href={`/u/${sis.username}`} className="flex-1 min-w-0">
                <p className="text-xs font-bold text-[#2C2623] truncate">{sis.displayName}</p>
                <p className="text-[10px] text-stone-400 truncate">
                  @{sis.username} · {sis.reason}
                </p>
              </Link>
              {actionFor(sis)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
