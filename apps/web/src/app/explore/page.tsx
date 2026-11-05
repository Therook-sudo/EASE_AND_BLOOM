'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Compass, TrendingUp, Search } from 'lucide-react';
import { Post } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import PostCard from '../../components/feed/PostCard';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { DiscussionThreadModal } from '../../components/feed/DiscussionThreadModal';
import { ReportContentModal, BlockSisterModal } from '../../components/modals/SafetyModals';
import AuthModal from '../../components/auth/AuthModal';
import { AppSidebar } from '../../components/layout/AppSidebar';
import { AppRightRail } from '../../components/layout/AppRightRail';

const topics = [
  { id: 'MentalHealth', label: '#MentalHealth' },
  { id: 'PhysicalHealth', label: '#PhysicalHealth' },
  { id: 'Wellness', label: '#Wellness' },
  { id: 'Motherhood', label: '#Motherhood' },
  { id: 'PCOS-Fertility', label: '#PCOS & Fertility' },
  { id: 'SelfCare', label: '#SelfCare' },
  { id: 'AskTheCommunity', label: '#AskTheCommunity' },
];

/**
 * Explore — X-style discovery surface.
 * Home = chronological conversations. Explore = what the community is loving
 * right now (trending sort, 7-day window, engagement-scored on the API).
 */
export default function ExplorePage() {
  const [activeTag, setActiveTag] = useState('all');
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeThreadPost, setActiveThreadPost] = useState<Post | null>(null);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [blockSister, setBlockSister] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    loadTrending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTag]);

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
    <div className="min-h-screen bg-[#FAF7F5] flex">
      <AuthModal />

      {/* X-like shell: left sidebar + centered feed + right rail on desktop */}
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm">
        {/* Top header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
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

        {/* Tag filter pills */}
        <div className="flex items-center space-x-2 px-5 py-2.5 border-b border-[#F0ECE7] overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'Everything' },
            ...topics,
          ].map((t) => {
            const active = activeTag === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTag(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#FE6CC5] text-white font-bold shadow-sm'
                    : 'bg-[#FAF5F0] text-stone-700 hover:bg-[#F2ECE6] border border-[#EBE5DF]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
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
              <p className="text-base">🌷</p>
              <h3 className="font-serif text-sm font-bold text-[#2C2623]">
                Nothing buzzing in #{activeTag === 'all' ? 'the garden' : activeTag} yet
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
        </div>
      </div>

      <AppRightRail />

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
