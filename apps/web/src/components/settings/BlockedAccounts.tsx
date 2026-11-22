'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import { toast } from '../ui/Toast';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { BunnyLoader } from '../ui/BunnyLoader';

interface Person {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
}

/** Settings > Privacy: everyone she has blocked or muted, with Unblock / Unmute. */
export function BlockedAccountsRow() {
  const { isAuthenticated } = useAuthStore();
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<{ blocked: Person[]; muted: Person[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useBodyScrollLock(open);
  if (!isAuthenticated) return null;

  const show = async () => {
    setOpen(true);
    setLists(null);
    try {
      setLists(await apiRequest<{ blocked: Person[]; muted: Person[] }>('/safety/me'));
    } catch {
      setLists({ blocked: [], muted: [] });
    }
  };

  const undo = async (what: 'block' | 'mute', person: Person) => {
    setBusy(`${what}-${person.userId}`);
    try {
      await apiRequest(`/safety/${what}/${person.userId}`, { method: 'DELETE' });
      setLists((l) =>
        l
          ? {
              blocked: what === 'block' ? l.blocked.filter((p) => p.userId !== person.userId) : l.blocked,
              muted: what === 'mute' ? l.muted.filter((p) => p.userId !== person.userId) : l.muted,
            }
          : l,
      );
      toast(what === 'block' ? `You unblocked ${person.displayName}.` : `You unmuted ${person.displayName}.`, 'success');
    } catch (err: any) {
      toast(err.message || 'Could not update right now.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const section = (title: string, empty: string, people: Person[], what: 'block' | 'mute') => (
    <div className="space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">{title}</p>
      {people.length === 0 ? (
        <p className="text-xs text-stone-500">{empty}</p>
      ) : (
        people.map((p) => (
          <div key={p.userId} className="flex items-center gap-3">
            <Link href={`/u/${p.username}`} className="flex items-center gap-3 flex-1 min-w-0">
              <span className="w-9 h-9 rounded-full overflow-hidden bg-[#FFF0F7] flex items-center justify-center text-xs font-bold text-[#FE6CC5] shrink-0">
                {p.avatarUrl ? <img src={p.avatarUrl} alt="" className="w-full h-full object-cover" /> : p.displayName.charAt(0)}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold text-[#2C2623] truncate">{p.displayName}</span>
                <span className="block text-[11px] text-stone-400 truncate">@{p.username}</span>
              </span>
            </Link>
            <button
              type="button"
              disabled={busy === `${what}-${p.userId}`}
              onClick={() => undo(what, p)}
              className="px-3 py-1.5 rounded-full border border-[#EBE5DF] text-[11px] font-bold text-[#2C2623] hover:bg-[#FAF7F5] disabled:opacity-50 shrink-0"
            >
              {what === 'block' ? 'Unblock' : 'Unmute'}
            </button>
          </div>
        ))
      )}
    </div>
  );

  return (
    <>
      <button type="button" onClick={show} className="w-full py-3 flex items-center justify-between text-left group">
        <div>
          <p className="text-xs font-semibold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
            Blocked and muted accounts
          </p>
          <p className="text-[11px] text-stone-500">See who you&apos;ve blocked or muted, and undo it</p>
        </div>
        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-2xl animate-in slide-in-from-bottom duration-200 max-h-[85vh] overflow-y-auto text-left"
          >
            <div className="flex items-center justify-between">
              <p className="text-base font-bold text-[#2C2623]">Blocked and muted</p>
              <button type="button" onClick={() => setOpen(false)} className="p-1 text-stone-400 hover:text-stone-700" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            {!lists ? (
              <BunnyLoader compact label="Bunny is checking your list…" />
            ) : (
              <>
                {section('Blocked', "You haven't blocked anyone.", lists.blocked, 'block')}
                {section('Muted', "You haven't muted anyone.", lists.muted, 'mute')}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
