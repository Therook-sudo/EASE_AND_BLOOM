'use client';

import React, { useEffect, useState } from 'react';
import { Check, UserPlus } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { showWelcomeInstall } from '../pwa/InstallAppPrompt';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { trackSignupCompleted } from '../../lib/meta-pixel';

const SHOW_EVENT = 'eb:show-follow-suggestions';

/**
 * Right after sign-up: suggest people to follow, then (on phones) offer the home screen.
 * Use this instead of calling showWelcomeInstall() directly after a new account is made.
 */
export const showSignupWelcome = () => {
  // Every new sign-up passes through here; counts it for adverts only if she allowed it
  trackSignupCompleted();
  setTimeout(() => window.dispatchEvent(new Event(SHOW_EVENT)), 400);
};

interface Suggestion {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string;
  reason: string;
  connection: 'none' | 'requested' | 'incoming' | 'following' | 'connected';
}

/** "Sisters you may want to follow", shown once after joining. */
export function FollowSuggestions() {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<Suggestion[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [followed, setFollowed] = useState<Set<string>>(new Set());

  useEffect(() => {
    const onShow = async () => {
      setFollowed(new Set());
      setPeople(null);
      setOpen(true);
      try {
        const list = await apiRequest<Suggestion[]>('/users/connections/suggestions?limit=8');
        const usable = Array.isArray(list) ? list : [];
        if (usable.length === 0) {
          // Nobody to suggest yet: go straight to the next step
          setOpen(false);
          showWelcomeInstall();
          return;
        }
        setPeople(usable);
      } catch {
        setOpen(false);
        showWelcomeInstall();
      }
    };
    window.addEventListener(SHOW_EVENT, onShow);
    return () => window.removeEventListener(SHOW_EVENT, onShow);
  }, []);

  const follow = async (p: Suggestion) => {
    setBusy(p.userId);
    try {
      await apiRequest(`/users/${p.userId}/follow`, { method: 'POST' });
      setFollowed((prev) => new Set(prev).add(p.userId));
    } catch (err: any) {
      toast(err.message || 'Could not follow right now.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const finish = () => {
    setOpen(false);
    if (followed.size > 0) {
      toast(`You followed ${followed.size} ${followed.size === 1 ? 'person' : 'people'}. You can message once they accept.`, 'success');
    }
    showWelcomeInstall();
  };

  useBodyScrollLock(open);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl animate-in slide-in-from-bottom duration-200 max-h-[90vh] flex flex-col text-left">
        <div className="p-6 pb-3">
          <p className="text-lg font-bold text-[#2C2623]">Welcome to Ease &amp; Bloom</p>
          <p className="text-sm text-stone-500 pt-1">Follow a few sisters to fill your feed. When they accept, you can message each other.</p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 divide-y divide-[#F3EFEA]">
          {!people ? (
            <p className="py-8 text-center text-xs text-stone-400">Finding sisters for you…</p>
          ) : (
            people.map((p) => {
              const done = followed.has(p.userId) || p.connection === 'requested' || p.connection === 'following' || p.connection === 'connected';
              return (
                <div key={p.userId} className="py-3 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full overflow-hidden bg-[#FFF0F7] flex items-center justify-center text-sm font-bold text-[#FE6CC5] shrink-0 border border-[#EBE5DF]">
                    {p.avatarUrl ? <img src={p.avatarUrl} alt="" className="w-full h-full object-cover" /> : p.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#2C2623] truncate">{p.displayName}</p>
                    <p className="text-[11px] text-stone-400 truncate">@{p.username} · {p.reason}</p>
                    {p.bio && <p className="text-xs text-stone-600 line-clamp-1 pt-0.5">{p.bio}</p>}
                  </div>
                  {done ? (
                    <span className="flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#EBE5DF] text-xs font-bold text-stone-500 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      Following
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy === p.userId}
                      onClick={() => follow(p)}
                      className="flex items-center gap-1 px-4 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold shrink-0 disabled:opacity-50"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Follow
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="p-6 pt-3 space-y-2 border-t border-[#F3EFEA]">
          <button
            type="button"
            onClick={finish}
            className="w-full py-3 rounded-full bg-[#2C2623] hover:bg-[#5B103F] text-white text-sm font-bold transition-colors"
          >
            {followed.size > 0 ? 'Done' : 'Skip for now'}
          </button>
        </div>
      </div>
    </div>
  );
}
