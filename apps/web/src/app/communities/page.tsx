'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, EyeOff } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { CommunitySummary } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { toast } from '../../components/ui/Toast';
import { AppSidebar } from '../../components/layout/AppSidebar';
import AuthModal from '../../components/auth/AuthModal';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { BunnyLoader } from '../../components/ui/BunnyLoader';

type Tab = 'all' | 'mine';

/**
 * Communities — one screen with every official community in a single list.
 * Members join, leave or hide them here; nobody creates their own.
 */
export default function CommunitiesPage() {
  const router = useRouter();
  const { isAuthenticated, openAuthModal } = useAuthStore();
  // "?tab=mine" (from the home feed) opens My Communities
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [openedOnMine, setOpenedOnMine] = useState(false);
  const openedOnMineRef = useRef(false);
  openedOnMineRef.current = openedOnMine || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'mine');
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'mine') {
      setActiveTab('mine');
      setOpenedOnMine(true);
    }
  }, []);
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [fadingSlugs, setFadingSlugs] = useState<string[]>([]);
  const [leaving, setLeaving] = useState<CommunitySummary | null>(null);
  // Freeze the page behind this screen's pop-ups so it doesn't move
  useBodyScrollLock(Boolean(leaving));
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeVisible, setNoticeVisible] = useState(false);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // One list holds everything; "My Communities" is the joined ones
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiRequest<CommunitySummary[]>('/communities')
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res) ? res : [];
        setCommunities(list);
        // Opened from home but hasn't joined any yet: show them all to pick from
        if (openedOnMineRef.current && !list.some((c) => c.isJoined)) setActiveTab('all');
      })
      .catch(() => !cancelled && setCommunities([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  /** Small message that slides up from the bottom */
  const showNotice = (message: string) => {
    setNotice(message);
    setNoticeVisible(true);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNoticeVisible(false), 2600);
  };

  const setJoined = (slug: string, isJoined: boolean) =>
    setCommunities((prev) => prev.map((c) => (c.slug === slug ? { ...c, isJoined } : c)));

  const handleJoin = async (community: CommunitySummary) => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    setBusySlug(community.slug);
    setJoined(community.slug, true);
    try {
      await apiRequest(`/communities/${community.slug}/join`, { method: 'POST' });
      // Straight into the community, where the welcome shows
      router.push(`/communities/${community.slug}?welcome=1`);
    } catch (err: any) {
      setJoined(community.slug, false);
      toast(err.message || 'Could not join right now.', 'error');
    } finally {
      setBusySlug(null);
    }
  };

  const confirmLeave = async () => {
    if (!leaving) return;
    const community = leaving;
    setLeaving(null);
    setBusySlug(community.slug);
    setJoined(community.slug, false);
    try {
      await apiRequest(`/communities/${community.slug}/leave`, { method: 'POST' });
      showNotice(`You left ${community.name}.`);
    } catch (err: any) {
      setJoined(community.slug, true);
      toast(err.message || 'Could not leave right now.', 'error');
    } finally {
      setBusySlug(null);
    }
  };

  const handleHide = async (community: CommunitySummary) => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    // Fade the row out softly, then take it off the list
    setFadingSlugs((prev) => [...prev, community.slug]);
    showNotice("Got it. We won't show this one.");
    setTimeout(() => {
      setCommunities((prev) => prev.filter((c) => c.slug !== community.slug));
      setFadingSlugs((prev) => prev.filter((s) => s !== community.slug));
    }, 400);
    try {
      await apiRequest(`/communities/${community.slug}/hide`, { method: 'POST' });
    } catch {
      // It stays hidden for this visit; it may come back next time
    }
  };

  const list = activeTab === 'mine' ? communities.filter((c) => c.isJoined) : communities;

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex justify-center">
      <AuthModal />
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-24">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center space-x-3">
          <Link
            href="/"
            className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full hover:bg-stone-100 transition-colors"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="font-sans font-bold text-lg text-[#1A1A1A]">Communities</h1>
        </header>

        {/* Tabs */}
        <div className="flex border-b border-[#EBE5DF]">
          {([
            { id: 'all', label: 'All communities' },
            { id: 'mine', label: 'My Communities' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 py-3 text-center text-sm transition-colors relative ${
                activeTab === t.id ? 'font-bold text-[#2C2623]' : 'text-stone-400 hover:text-stone-600'
              }`}
            >
              {t.label}
              {activeTab === t.id && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 rounded-full bg-[#FE6CC5]" />
              )}
            </button>
          ))}
        </div>

        {/* The list */}
        {loading ? (
          <BunnyLoader label="Bunny is gathering communities…" />
        ) : list.length === 0 ? (
          <div className="py-16 px-8 text-center space-y-2">
            <p className="text-2xl">✨</p>
            <p className="text-sm text-stone-600 leading-relaxed max-w-xs mx-auto">
              {activeTab === 'mine'
                ? "You haven't joined any communities yet. Start with one that feels like you."
                : "You've hidden every community. Check back soon for new ones."}
            </p>
          </div>
        ) : (
          <ul>
            {list.map((c, index) => {
              const showSection = Boolean(c.section) && c.section !== list[index - 1]?.section;
              const fading = fadingSlugs.includes(c.slug);
              return (
                <React.Fragment key={c.slug}>
                  {showSection && (
                    <li className="px-5 pt-6 pb-2 text-xs font-bold uppercase tracking-wide text-[#C2185B] border-t border-[#F0ECE7]">
                      {c.section}
                    </li>
                  )}
                  <li
                    className={`flex items-center gap-4 px-5 py-4 border-b border-[#F3EFEA] transition-all duration-300 ${
                      fading ? 'opacity-0 -translate-x-2' : 'opacity-100'
                    }`}
                  >
                    {/* Tapping the picture or name opens the community */}
                    <Link href={`/communities/${c.slug}`} className="flex flex-1 min-w-0 items-center gap-4">
                      {/* Round picture on a soft circle in the community's colour */}
                      <div
                        className="w-14 h-14 rounded-full flex items-center justify-center text-2xl shrink-0"
                        style={{ backgroundColor: c.bannerColor || '#FCE4EF' }}
                        aria-hidden="true"
                      >
                        {c.iconEmoji || '💬'}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#2C2623] leading-snug">{c.name}</p>
                        {c.description && (
                          <p className="text-xs text-stone-400 leading-snug pt-0.5">{c.description}</p>
                        )}
                      </div>
                    </Link>

                    <div className="flex items-center gap-2 shrink-0">
                      {c.isJoined ? (
                        <button
                          type="button"
                          disabled={busySlug === c.slug}
                          onClick={() => setLeaving(c)}
                          className="flex items-center gap-1 px-4 py-1.5 rounded-full border border-[#FE6CC5] bg-white text-[#E0399B] text-xs font-bold transition-colors disabled:opacity-60"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Joined</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busySlug === c.slug}
                          onClick={() => handleJoin(c)}
                          className="px-5 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold transition-colors disabled:opacity-60"
                        >
                          Join
                        </button>
                      )}
                      {activeTab === 'all' && (
                        <button
                          type="button"
                          onClick={() => handleHide(c)}
                          className="p-1.5 text-stone-300 hover:text-stone-500 rounded-full transition-colors"
                          aria-label={`Hide ${c.name}`}
                          title="Hide"
                        >
                          <EyeOff className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </li>
                </React.Fragment>
              );
            })}
          </ul>
        )}
      </div>

      {/* Leave: "Stay" or "Leave" */}
      {leaving && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setLeaving(null)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center space-y-1.5">
              <p className="text-base font-bold text-[#2C2623]">Leave {leaving.name}?</p>
              <p className="text-xs text-stone-500">
                You can join again anytime.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setLeaving(null)}
                className="py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={confirmLeave}
                className="py-2.5 rounded-full border border-[#EBE5DF] bg-white text-stone-600 text-sm font-bold hover:bg-[#FAF7F5] transition-colors"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Small message that slides up from the bottom */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 bottom-24 lg:bottom-8 z-50 transition-all duration-300 pointer-events-none ${
          noticeVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
        role="status"
        aria-live="polite"
      >
        {notice && (
          <div className="px-4 py-2.5 rounded-full bg-[#2C2623] text-white text-xs font-semibold shadow-lg whitespace-nowrap">
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}
