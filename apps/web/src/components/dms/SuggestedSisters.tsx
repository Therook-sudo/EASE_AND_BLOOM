'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { UserPlus, Check } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';

export interface SuggestedSister {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string;
  followsYou: boolean;
  reason: string;
}

interface SuggestedSistersProps {
  /** Called when a follow makes the connection mutual, so the parent can show her in its mutuals list */
  onBecameMutual?: (sister: SuggestedSister) => void;
  limit?: number;
}

/** "Sisters to connect with" list shown in the new-message flows. */
export function SuggestedSisters({ onBecameMutual, limit = 6 }: SuggestedSistersProps) {
  const [sisters, setSisters] = useState<SuggestedSister[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest<SuggestedSister[]>(`/users/connections/suggestions?limit=${limit}`)
      .then((data) => !cancelled && setSisters(Array.isArray(data) ? data : []))
      .catch(() => !cancelled && setSisters([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [limit]);

  const toggleFollow = async (sis: SuggestedSister) => {
    setBusyId(sis.userId);
    try {
      const res = await apiRequest<{ isFollowing: boolean; isMutual: boolean }>(
        `/users/${sis.userId}/follow`,
        { method: 'POST' },
      );
      setFollowing((prev) => ({ ...prev, [sis.userId]: res.isFollowing }));
      if (res.isMutual) {
        toast(`You and ${sis.displayName} are connected 💜 You can message her now.`, 'success');
        // She now shows in the mutual sisters list, so drop her from suggestions
        setSisters((prev) => prev.filter((s) => s.userId !== sis.userId));
        onBecameMutual?.(sis);
      } else if (res.isFollowing) {
        toast(`You follow ${sis.displayName} 🌷 Once she follows back, you can chat.`, 'success');
      }
    } catch (err: any) {
      toast(err.message || 'Could not follow right now', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <p className="py-4 text-center text-[11px] text-stone-400">Finding sisters for you...</p>;
  }

  if (sisters.length === 0) {
    return (
      <p className="py-4 text-center text-[11px] text-stone-500 max-w-[240px] mx-auto leading-relaxed">
        You&apos;re following everyone we&apos;d suggest right now. Explore the feed to meet more sisters.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 px-1">
        Sisters you may want to connect with
      </p>
      {sisters.map((sis) => {
        const isFollowing = following[sis.userId];
        return (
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
            <button
              type="button"
              disabled={busyId === sis.userId}
              onClick={() => toggleFollow(sis)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center space-x-1 shrink-0 transition-colors disabled:opacity-50 ${
                isFollowing
                  ? 'bg-[#FAF7F5] text-stone-600 border border-[#EBE5DF]'
                  : 'bg-[#FFF0F7] text-[#5B103F] border border-[#FCE7F3] hover:bg-[#FCE7F3]'
              }`}
            >
              {isFollowing ? <Check className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
              <span>{isFollowing ? 'Following' : sis.followsYou ? 'Follow back' : 'Follow'}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
