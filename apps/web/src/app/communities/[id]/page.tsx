'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Check, EyeOff, Plus } from 'lucide-react';
import { useAuthStore } from '../../../lib/auth-store';
import { CommunitySummary, Post } from '../../../lib/types';
import { apiRequest } from '../../../lib/api';
import { toast } from '../../../components/ui/Toast';
import { AppSidebar } from '../../../components/layout/AppSidebar';
import AuthModal from '../../../components/auth/AuthModal';
import PostCard from '../../../components/feed/PostCard';
import { GuestGate } from '../../../components/auth/GuestGate';
import CreatePostModal from '../../../components/feed/CreatePostModal';
import { DiscussionThreadModal } from '../../../components/feed/DiscussionThreadModal';
import { ReportContentModal, BlockSisterModal } from '../../../components/modals/SafetyModals';
import { useRefreshOnReturn } from '../../../lib/useRefreshOnReturn';
import { useBodyScrollLock } from '../../../lib/useBodyScrollLock';
import { BunnyLoader } from '../../../components/ui/BunnyLoader';
import { usePagedFeed } from '../../../lib/usePagedFeed';
import { FeedEnd } from '../../../components/feed/FeedEnd';

type Sort = 'popular' | 'newest';

/**
 * One community: a big header (picture, name, line, Join), Popular / Newest,
 * and every post shared there. Members post with the + button.
 */
function CommunityContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const slugOrId = String(params?.id || '');
  const { isAuthenticated, openAuthModal } = useAuthStore();

  const [community, setCommunity] = useState<CommunitySummary | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [sort, setSort] = useState<Sort>('newest');
  const [loading, setLoading] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  // Freeze the page behind this screen's pop-ups so it doesn't move
  useBodyScrollLock(confirmLeave);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [activeThreadPost, setActiveThreadPost] = useState<Post | null>(null);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [blockSister, setBlockSister] = useState<{ id: string; name: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeVisible, setNoticeVisible] = useState(false);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Small message that slides up from the bottom */
  const showNotice = (message: string) => {
    setNotice(message);
    setNoticeVisible(true);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNoticeVisible(false), 2600);
  };

  // The community itself
  useEffect(() => {
    if (!slugOrId) return;
    let cancelled = false;
    setLoading(true);
    apiRequest<CommunitySummary>(`/communities/${encodeURIComponent(slugOrId)}`)
      .then((res) => !cancelled && setCommunity(res))
      .catch(() => !cancelled && setCommunity(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [slugOrId, isAuthenticated]);

  // Arriving straight after tapping Join on the list
  useEffect(() => {
    if (community && searchParams.get('welcome')) {
      showNotice(`Welcome to ${community.name}!`);
      router.replace(`/communities/${community.slug}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [community?.id]);

  // Its posts, popular or newest
  // Newest keeps loading older posts as she scrolls; Popular is the top 50
  const feed = usePagedFeed({
    endpoint: community
      ? `/posts?communityId=${encodeURIComponent(community.id)}&sort=${sort === 'popular' ? 'trending&limit=50' : 'recent'}`
      : null,
    setPosts,
    setLoading: setLoadingPosts,
  });
  const loadPosts = feed.load;

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  // iPhone resumes the PWA instead of reloading: keep the community live
  useRefreshOnReturn(() => loadPosts(true), {
    enabled: Boolean(community),
    intervalMs: 20_000,
  });

  const handleJoin = async () => {
    if (!isAuthenticated || !community) {
      openAuthModal('register');
      return;
    }
    setJoinBusy(true);
    try {
      await apiRequest(`/communities/${community.slug}/join`, { method: 'POST' });
      setCommunity({ ...community, isJoined: true });
      showNotice(`Welcome to ${community.name}!`);
    } catch (err: any) {
      toast(err.message || 'Could not join right now.', 'error');
    } finally {
      setJoinBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!community) return;
    setConfirmLeave(false);
    setJoinBusy(true);
    try {
      await apiRequest(`/communities/${community.slug}/leave`, { method: 'POST' });
      setCommunity({ ...community, isJoined: false });
      showNotice(`You left ${community.name}.`);
    } catch (err: any) {
      toast(err.message || 'Could not leave right now.', 'error');
    } finally {
      setJoinBusy(false);
    }
  };

  const handleHide = async () => {
    if (!isAuthenticated || !community) {
      openAuthModal('register');
      return;
    }
    try {
      await apiRequest(`/communities/${community.slug}/hide`, { method: 'POST' });
      toast("Got it. We won't show this one.", 'success');
      router.push('/communities');
    } catch (err: any) {
      toast(err.message || 'Could not hide right now.', 'error');
    }
  };

  const openCompose = () => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    setIsComposeOpen(true);
  };

  const isMember = Boolean(community?.isJoined);
  const color = community?.bannerColor || '#FCE4EF';

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex justify-center">
      <AuthModal />
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-28">
        {loading ? (
          <div className="py-16 text-center text-xs text-stone-400">Opening the community…</div>
        ) : !community ? (
          <div className="py-16 px-6 text-center space-y-3">
            <h2 className="text-sm font-bold text-[#2C2623]">Community not found</h2>
            <Link
              href="/communities"
              className="inline-block px-5 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white font-semibold text-xs transition-colors"
            >
              See all communities
            </Link>
          </div>
        ) : (
          <>
            {/* Header: the community's colour, a big picture, name, line and Join */}
            <div className="relative overflow-hidden px-5 pt-4 pb-6" style={{ backgroundColor: color }}>
              <span
                className="absolute -right-4 top-6 text-[120px] leading-none opacity-30 select-none pointer-events-none"
                aria-hidden="true"
              >
                {community.iconEmoji || '🌸'}
              </span>

              <Link
                href="/communities"
                className="relative inline-flex p-1.5 -ml-1.5 text-[#2C2623] rounded-full hover:bg-white/50 transition-colors"
                aria-label="Back to communities"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>

              <div className="relative pt-8 pr-16 space-y-2">
                <p className="text-4xl" aria-hidden="true">{community.iconEmoji || '🌸'}</p>
                <h1 className="font-sans text-2xl font-extrabold text-[#2C2623] leading-tight">
                  {community.name}
                </h1>
                {community.description && (
                  <p className="text-sm text-[#4A403B] leading-snug">{community.description}</p>
                )}
              </div>

              <div className="relative flex items-center gap-3 pt-5">
                {isMember ? (
                  <button
                    type="button"
                    disabled={joinBusy}
                    onClick={() => setConfirmLeave(true)}
                    className="flex items-center justify-center gap-1.5 w-36 py-2.5 rounded-full border-2 border-[#FE6CC5] bg-white text-[#E0399B] text-sm font-bold transition-colors disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" />
                    <span>Joined</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={joinBusy}
                    onClick={handleJoin}
                    className="w-36 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-60"
                  >
                    Join
                  </button>
                )}
                {!isMember && (
                  <button
                    type="button"
                    onClick={handleHide}
                    className="p-2 text-[#2C2623]/50 hover:text-[#2C2623] rounded-full transition-colors"
                    aria-label={`Hide ${community.name}`}
                    title="Hide"
                  >
                    <EyeOff className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>

            {/* Popular / Newest */}
            <div className="flex items-center gap-2 px-4 py-4 border-b border-[#F3EFEA]">
              {([
                { id: 'popular', label: 'Popular' },
                { id: 'newest', label: 'Newest' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSort(t.id)}
                  className={`px-4 py-1.5 rounded-full text-sm font-bold transition-colors ${
                    sort === t.id
                      ? 'bg-[#FE6CC5] text-white'
                      : 'bg-[#F3EFEA] text-stone-600 hover:bg-[#EBE5DF]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Posts */}
            <div className="px-4 py-4 space-y-4">
              {loadingPosts && posts.length === 0 ? (
                <BunnyLoader label="Bunny is fetching the latest posts…" />
              ) : posts.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-3">
                  <p className="text-3xl">{community.iconEmoji || '🌸'}</p>
                  <h3 className="text-sm font-bold text-[#2C2623]">No posts here yet</h3>
                  <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                    {isMember
                      ? 'Be the first to start a conversation.'
                      : 'Join to start the first conversation.'}
                  </p>
                  {isMember && (
                    <button
                      type="button"
                      onClick={openCompose}
                      className="px-5 py-2 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold transition-colors"
                    >
                      Write a post
                    </button>
                  )}
                </div>
              ) : (
                posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onDeletePost={(postId) => setPosts((prev) => prev.filter((p) => p.id !== postId))}
                    onPostUpdated={(updated) =>
                      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                    }
                    onOpenThread={(p) => setActiveThreadPost(p)}
                    onOpenDirectMessage={(id) => router.push(`/messages?user=${id}`)}
                    onOpenReport={(p) => setReportPost(p)}
                    onOpenBlock={(id, name) => setBlockSister({ id, name })}
                  />
                ))
              )}
              {!loadingPosts && posts.length > 0 && isAuthenticated && (
                <FeedEnd
                  sentinelRef={feed.sentinelRef}
                  hasMore={feed.hasMore}
                  loadingMore={feed.loadingMore}
                  failed={feed.loadMoreFailed}
                  onRetry={feed.loadMore}
                />
              )}
              {posts.length > 0 && <GuestGate />}
            </div>
          </>
        )}
      </div>

      {/* Write a post here (members) */}
      {community && isMember && (
        <button
          type="button"
          onClick={openCompose}
          className="fixed right-5 bottom-24 lg:bottom-8 z-40 w-14 h-14 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white shadow-lg flex items-center justify-center transition-colors"
          aria-label={`Write a post in ${community.name}`}
          title="Write a post"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      <CreatePostModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onPostCreated={(newPost) => {
          setIsComposeOpen(false);
          if (newPost?.id) {
            setSort('newest');
            setPosts((prev) => [newPost, ...prev.filter((p) => p?.id !== newPost.id)]);
          } else {
            loadPosts();
          }
        }}
        communityId={community?.id}
      />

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

      {/* Leave: "Stay" or "Leave" */}
      {confirmLeave && community && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setConfirmLeave(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center space-y-1.5">
              <p className="text-base font-bold text-[#2C2623]">Leave {community.name}?</p>
              <p className="text-xs text-stone-500">You can join again anytime.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmLeave(false)}
                className="py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={handleLeave}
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

export default function CommunityPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-[#FAF7F5] flex items-center justify-center text-xs text-stone-400">Opening the community…</div>}
    >
      <CommunityContent />
    </Suspense>
  );
}
