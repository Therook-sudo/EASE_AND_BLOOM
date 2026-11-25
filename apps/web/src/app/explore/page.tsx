'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Compass, Search, Sparkles, Hash } from 'lucide-react';
import { Post, Trend, TrendingHashtag } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import PostCard from '../../components/feed/PostCard';
import { GuestGate } from '../../components/auth/GuestGate';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { DiscussionThreadModal } from '../../components/feed/DiscussionThreadModal';
import { ReportContentModal, BlockSisterModal } from '../../components/modals/SafetyModals';
import AuthModal from '../../components/auth/AuthModal';
import { AppSidebar } from '../../components/layout/AppSidebar';
import { BunnyLoader } from '../../components/ui/BunnyLoader';
import { TrendHero, TrendRow } from '../../components/trends/TrendCard';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { FOR_YOU_KEY, TREND_CATEGORIES, trendCategory } from '../../lib/trends';

const TABS = [
  { key: FOR_YOU_KEY, label: 'For you', emoji: '💖', accent: '#FE6CC5' },
  ...TREND_CATEGORIES,
];

/**
 * Explore — two layers of discovery.
 *
 * "Trends for you" is the editorial side: one warm, short read from every
 * corner (skincare, beauty, hair, nails, fashion, bags, celebrity, music,
 * food) plus five fresh stories per tab, refreshed daily.
 *
 * Below it, "Happening in the community" keeps the real, chronological pulse:
 * the posts sisters are loving this week, filtered by a community hashtag.
 */
export default function ExplorePage() {
  const [activeTab, setActiveTab] = useState(FOR_YOU_KEY);
  const [trends, setTrends] = useState<Trend[]>([]);
  const [loadingTrends, setLoadingTrends] = useState(true);

  const [activeTag, setActiveTag] = useState('all');
  const [trendingTags, setTrendingTags] = useState<TrendingHashtag[]>([]);
  const [loadingTags, setLoadingTags] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeThreadPost, setActiveThreadPost] = useState<Post | null>(null);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [blockSister, setBlockSister] = useState<{ id: string; name: string } | null>(null);

  // Hashtags are created by the community itself, so this panel can be empty.
  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{ items: TrendingHashtag[] }>('/hashtags/trending');
        setTrendingTags(Array.isArray(res?.items) ? res.items : []);
      } catch {
        setTrendingTags([]);
      } finally {
        setLoadingTags(false);
      }
    })();
  }, []);

  const loadTrends = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingTrends(true);
      try {
        if (activeTab === FOR_YOU_KEY) {
          const res = await apiRequest<Trend[]>('/trends/for-you');
          setTrends(Array.isArray(res) ? res : []);
        } else {
          const res = await apiRequest<{ items: Trend[] }>(
            `/trends?category=${encodeURIComponent(activeTab)}&limit=5`,
          );
          setTrends(res?.items || []);
        }
      } catch {
        if (!silent) setTrends([]);
      } finally {
        if (!silent) setLoadingTrends(false);
      }
    },
    [activeTab],
  );

  useEffect(() => {
    void loadTrends();
  }, [loadTrends]);

  // iPhone resumes the app from memory, so today's stories could be stale.
  useRefreshOnReturn(() => loadTrends(true));

  const loadTrendingPosts = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ sort: 'trending', limit: '25' });
      if (activeTag !== 'all') query.set('tag', activeTag);
      const res = await apiRequest<{ items: Post[] }>(`/posts?${query.toString()}`);
      setPosts(res.items || []);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [activeTag]);

  useEffect(() => {
    void loadTrendingPosts();
  }, [loadTrendingPosts]);

  const activeMeta =
    activeTab === FOR_YOU_KEY
      ? { label: 'For you', emoji: '💖' }
      : trendCategory(activeTab);
  // Lead with the freshest story in the mix, then keep the rest in tab order.
  const orderedTrends =
    activeTab === FOR_YOU_KEY
      ? [...trends].sort(
          (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
        )
      : trends;
  const [hero, ...rest] = orderedTrends;

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex justify-center">
      <AuthModal />

      {/* X-like shell: left sidebar + centered feed + right rail on desktop */}
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm">
        {/* Top header */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link
              href="/"
              className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full hover:bg-stone-100 transition-colors lg:hidden"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="lg:hidden">
              <BrandLogo variant="header" />
            </div>
            <span className="hidden lg:flex items-center space-x-1.5 text-[#5B103F] font-serif text-sm font-bold">
              <Compass className="w-4 h-4" />
              Explore
            </span>
          </div>
          <span className="flex items-center space-x-1 text-[10px] text-stone-400">
            <Sparkles className="w-3.5 h-3.5 text-[#FE6CC5]" />
            Fresh stories, every day
          </span>
        </header>

        {/* Find sisters — the visible username search entry */}
        <div className="px-4 pt-3 pb-3">
          <Link
            href="/search"
            className="flex items-center space-x-2 rounded-full border border-[#EBE5DF] bg-[#FAF7F5] px-4 py-2.5 text-xs text-stone-400 transition-colors hover:border-[#FE6CC5] hover:text-stone-600"
          >
            <Search className="w-4 h-4" />
            <span>Search sisters by name or @username</span>
          </Link>
        </div>

        {/* The trend tabs — one per industry, plus the For You mix */}
        <div className="border-b border-[#F0ECE7] bg-white">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-4 pb-3 pt-1">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  aria-pressed={isActive}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                    isActive
                      ? 'border-[#5B103F] bg-[#5B103F] text-white shadow-sm'
                      : 'border-[#EBE5DF] bg-[#FAF7F5] text-stone-600 hover:border-[#F3B8D4] hover:text-[#5B103F]'
                  }`}
                >
                  <span aria-hidden="true" className="mr-1">
                    {tab.emoji}
                  </span>
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Trends for you */}
        <section className="bg-[#FFFBFE] border-b border-[#F0ECE7] px-4 py-4">
          <div className="pb-3">
            <h2 className="flex items-center space-x-1.5 font-sans text-base font-bold tracking-tight text-[#1A1A1A]">
              <Sparkles className="w-4 h-4 text-[#FE6CC5]" />
              <span>Trends for you</span>
            </h2>
            <p className="pt-0.5 text-[11px] text-stone-400">
              {activeTab === FOR_YOU_KEY
                ? 'One story from every corner of the world, chosen for today'
                : `The ${activeMeta.label.toLowerCase()} stories everyone is talking about today`}
            </p>
          </div>

          {loadingTrends ? (
            <BunnyLoader compact label="Bunny is gathering today's stories…" />
          ) : trends.length === 0 ? (
            <div className="rounded-3xl border border-[#EBE5DF] bg-white px-5 py-8 text-center">
              <p className="font-serif text-sm font-bold text-[#2C2623]">
                Today's stories are still being written
              </p>
              <p className="mx-auto max-w-xs pt-1 text-xs leading-relaxed text-stone-500">
                Bunny is reading the news and warming up the next batch. Check back in a little
                while — there is always something new here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {hero && <TrendHero trend={hero} />}
              {rest.map((trend) => (
                <TrendRow key={trend.id} trend={trend} />
              ))}
            </div>
          )}
        </section>

        {/* Community hashtag chips — real usage, as a light secondary filter */}
        {!loadingTags && trendingTags.length > 0 && (
          <div className="border-b border-[#F0ECE7] px-4 py-3">
            <div className="flex items-center space-x-1.5 pb-2">
              <Hash className="w-3.5 h-3.5 text-[#FE6CC5]" />
              <h3 className="text-[11px] font-bold uppercase tracking-wide text-stone-500">
                Community buzz
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTag('all')}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  activeTag === 'all'
                    ? 'border-[#FE6CC5] bg-[#FFF0F7] text-[#B5176F]'
                    : 'border-[#EBE5DF] bg-white text-stone-500 hover:border-[#F3B8D4]'
                }`}
              >
                All
              </button>
              {trendingTags.slice(0, 8).map((t) => (
                <button
                  key={t.slug}
                  type="button"
                  onClick={() => setActiveTag(t.slug)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    activeTag === t.slug
                      ? 'border-[#FE6CC5] bg-[#FFF0F7] text-[#B5176F]'
                      : 'border-[#EBE5DF] bg-white text-stone-500 hover:border-[#F3B8D4]'
                  }`}
                >
                  #{t.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Trending posts */}
        <div className="px-4 py-3 space-y-4">
          <div className="flex items-center justify-between px-1 pb-1">
            <h1 className="font-sans font-bold text-xl text-[#1A1A1A] tracking-tight">
              Happening in the community
            </h1>
          </div>

          {loading ? (
            <BunnyLoader label="Bunny is finding what sisters love this week…" />
          ) : posts.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-2 bg-[#FAF7F5] rounded-3xl border border-[#EBE5DF] my-2">
              <h3 className="font-serif text-sm font-bold text-[#2C2623]">
                Nothing in {activeTag === 'all' ? 'Explore' : `#${activeTag}`} yet
              </h3>
              <p className="text-xs text-stone-500">
                Posts with the most love and replies from the last 7 days appear here.
              </p>
              <Link
                href="/"
                className="inline-block mt-1 px-5 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white font-semibold text-xs transition-colors shadow-sm"
              >
                Back to your feed
              </Link>
            </div>
          ) : (
            posts
              .filter((p): p is Post => Boolean(p && p.id))
              .map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onPostUpdated={(updated) =>
                    setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                  }
                  onDeletePost={(postId) =>
                    setPosts((prev) => prev.filter((p) => p.id !== postId))
                  }
                  onOpenThread={(p) => setActiveThreadPost(p)}
                  onOpenDirectMessage={() => undefined}
                  onOpenReport={(p) => setReportPost(p)}
                  onOpenBlock={(id, name) => setBlockSister({ id, name })}
                />
              ))
          )}
          {posts.length > 0 && <GuestGate />}
        </div>
      </div>

      {/* Modals */}
      <DiscussionThreadModal
        post={activeThreadPost}
        isOpen={Boolean(activeThreadPost)}
        onClose={() => setActiveThreadPost(null)}
        onPostUpdated={(updated) => {
          setActiveThreadPost(updated);
          setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        }}
      />
      <ReportContentModal
        isOpen={Boolean(reportPost)}
        onClose={() => setReportPost(null)}
        postId={reportPost?.id}
        authorDisplayName={reportPost?.author.displayName}
      />
      <BlockSisterModal
        isOpen={Boolean(blockSister)}
        onClose={() => setBlockSister(null)}
        targetUserId={blockSister?.id}
        targetDisplayName={blockSister?.name}
        onBlocked={() => {
          if (blockSister) {
            setPosts((prev) => prev.filter((p) => p.author.id !== blockSister.id));
          }
        }}
      />
    </div>
  );
}
