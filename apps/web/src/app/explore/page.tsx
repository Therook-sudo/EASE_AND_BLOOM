'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Compass, TrendingUp, Search, Flame } from 'lucide-react';
import { Post, TrendingHashtag } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import PostCard from '../../components/feed/PostCard';
import { GuestGate } from '../../components/auth/GuestGate';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { DiscussionThreadModal } from '../../components/feed/DiscussionThreadModal';
import { ReportContentModal, BlockSisterModal } from '../../components/modals/SafetyModals';
import AuthModal from '../../components/auth/AuthModal';
import { AppSidebar } from '../../components/layout/AppSidebar';

/**
 * Explore — X-style discovery surface.
 * Home = chronological conversations. Explore = what the community is loving
 * right now (trending sort, 7-day window, engagement-scored on the API).
 */
export default function ExplorePage() {
  const [activeTag, setActiveTag] = useState('all');
  const [trendingTags, setTrendingTags] = useState<TrendingHashtag[]>([]);
  const [loadingTags, setLoadingTags] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeThreadPost, setActiveThreadPost] = useState<Post | null>(null);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [blockSister, setBlockSister] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    loadTrending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTag]);

  // The hashtag trends engine — real usage only, nothing hardcoded.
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

  const loadTrending = async () => {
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
  };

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
            <TrendingUp className="w-3.5 h-3.5 text-[#FE6CC5]" />
            Most-loved this week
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

        {/* Trends for you — user-created hashtags ranked by the trending engine */}
        <div className="border-b border-[#F0ECE7] bg-[#FAF7F5]/60">
          <div className="px-4 pt-3 pb-2">
            <h2 className="font-sans font-bold text-base text-[#1A1A1A] tracking-tight flex items-center space-x-1.5">
              <Flame className="w-4 h-4 text-[#FE6CC5]" />
              Trends for you
            </h2>
          </div>
          {loadingTags ? (
            <div className="px-4 py-4 text-xs text-stone-400">Checking the pulse of the community…</div>
          ) : trendingTags.length === 0 ? (
            <div className="px-4 py-4 text-xs text-stone-500 leading-relaxed">
              <p className="font-semibold text-[#2C2623] text-xs pb-1">No hashtags trending yet</p>
              Hashtags are created by the community itself — just add <span className="font-bold">#YourHashtag</span>{' '}
              inside a post and it can start trending.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0ECE7] pb-1">
              {trendingTags.map((t, i) => (
                <li key={t.slug}>
                  <button
                    onClick={() => setActiveTag(t.slug)}
                    className={`w-full px-4 py-2.5 flex items-center justify-between text-left transition-colors ${
                      activeTag === t.slug ? 'bg-[#FFF0F7]' : 'hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start space-x-3 min-w-0">
                      <span className="text-xs font-bold text-stone-300 w-4 pt-0.5">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#2C2623] truncate">#{t.name}</p>
                        <p className="text-[10px] text-stone-400">
                          {t.postsCount} {t.postsCount === 1 ? 'post' : 'posts'} ·{' '}
                          {t.likesCount} likes this week
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full shrink-0 ${
                        t.trend === 'hot'
                          ? 'bg-rose-100 text-rose-700'
                          : t.trend === 'rising'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {t.trend}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {activeTag !== 'all' && (
            <div className="px-4 pb-3">
              <button
                onClick={() => setActiveTag('all')}
                className="text-[11px] font-semibold text-[#FE6CC5] hover:text-[#e855b0]"
              >
                Clear filter — show everything
              </button>
            </div>
          )}
        </div>

        {/* Trending posts */}
        <div className="px-4 py-3 space-y-4">
          <div className="flex items-center justify-between px-1 pb-1">
            <h1 className="font-sans font-bold text-xl text-[#1A1A1A] tracking-tight">
              Happening in the community
            </h1>
          </div>

          {loading ? (
            <div className="py-16 text-center text-xs text-stone-400">
              Finding what sisters are loving this week…
            </div>
          ) : posts.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-2 bg-[#FAF7F5] rounded-3xl border border-[#EBE5DF] my-2">
              <p className="text-base">✨</p>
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
