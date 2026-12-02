'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Pencil,
  Home as HomeIcon,
  Compass,
  Plus,
  MessageCircle,
  User as UserIcon,
  Settings as SettingsIcon,
  Sparkles,
  Search,
  Users as UsersIcon,
  Trophy,
} from 'lucide-react';
import { useAuthStore } from '../lib/auth-store';
import { Post, CommunityNote, CommunitySummary } from '../lib/types';
import { apiRequest } from '../lib/api';
import AuthModal from '../components/auth/AuthModal';
import ProfileModal from '../components/auth/ProfileModal';
import CreatePostModal from '../components/feed/CreatePostModal';
import PostCard from '../components/feed/PostCard';
import { TrendActivityCard, TrendActivity } from '../components/trends/TrendActivityCard';
import { GuestGate } from '../components/auth/GuestGate';
import ProposeNoteModal from '../components/notes/ProposeNoteModal';
import NoteRatingModal from '../components/notes/NoteRatingModal';
import ReviewQueueModal from '../components/notes/ReviewQueueModal';
import { DiscussionThreadModal } from '../components/feed/DiscussionThreadModal';
import { AccountSettingsModal } from '../components/settings/AccountSettingsModal';
import { ReportContentModal, BlockSisterModal } from '../components/modals/SafetyModals';
import { BrandLogo } from '../components/brand/BrandLogo';
import { NotificationDrawer } from '../components/notifications/NotificationDrawer';
import { AppSidebar } from '../components/layout/AppSidebar';
import { useRefreshOnReturn } from '../lib/useRefreshOnReturn';
import { BunnyLoader } from '../components/ui/BunnyLoader';
import { useUnreadMessages } from '../lib/useUnreadMessages';
import { usePagedFeed } from '../lib/usePagedFeed';
import { FeedEnd } from '../components/feed/FeedEnd';
import { CHALLENGE_UPDATED_EVENT } from '../components/challenge/ChallengeWatcher';

export default function HomeFeed() {
  const router = useRouter();
  const { user, isAuthenticated, openAuthModal, openProfileModal, initialize, logout } =
    useAuthStore();

  // Communities strip takes the place of the old hardcoded hashtag pills (X-style)
  const [myCommunities, setMyCommunities] = useState<CommunitySummary[]>([]);
  const [activeCommunityId, setActiveCommunityId] = useState<string | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [proposePost, setProposePost] = useState<Post | null>(null);
  const [rateNote, setRateNote] = useState<CommunityNote | null>(null);
  const [isReviewQueueOpen, setIsReviewQueueOpen] = useState(false);
  const [activeThreadPost, setActiveThreadPost] = useState<Post | null>(null);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [blockSister, setBlockSister] = useState<{ id: string; name: string } | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [challengeDot, setChallengeDot] = useState(false);

  // The trophy's pink dot: the challenge is live and today's task isn't done yet
  useEffect(() => {
    if (!isAuthenticated) return;
    const check = () =>
      apiRequest<{ live: boolean; todayDone: boolean }>('/challenge/badge')
        .then((r) => setChallengeDot(Boolean(r?.live && !r.todayDone)))
        .catch(() => {});
    check();
    const t = setInterval(check, 5 * 60 * 1000);
    window.addEventListener(CHALLENGE_UPDATED_EVENT, check);
    return () => {
      clearInterval(t);
      window.removeEventListener(CHALLENGE_UPDATED_EVENT, check);
    };
  }, [isAuthenticated]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initialize();
  }, [initialize]);

  // Hashtags moved to Explore — the home feed is the general timeline,
  // optionally scoped to one community via the strip below.
  const feed = usePagedFeed({
    endpoint: activeCommunityId ? `/posts?communityId=${encodeURIComponent(activeCommunityId)}` : '/posts',
    setPosts,
    setLoading,
  });
  const loadFeed = feed.load;
  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // Pink dot only when there is something genuinely unread
  // Refreshes every minute so new follows and follow requests show without a reload
  useEffect(() => {
    if (!isAuthenticated) return;
    const refresh = async () => {
      try {
        const res = await apiRequest<{ unreadCount?: number }>('/notifications');
        setUnreadNotifications(res?.unreadCount || 0);
      } catch {
        setUnreadNotifications(0);
      }
    };
    refresh();
    const timer = setInterval(refresh, 60_000);
    return () => clearInterval(timer);
  }, [isAuthenticated, isNotificationOpen]);

  // Joined communities for the strip
  useEffect(() => {
    if (!isAuthenticated) {
      setMyCommunities([]);
      return;
    }
    (async () => {
      try {
        const res = await apiRequest<CommunitySummary[]>('/communities/mine');
        setMyCommunities(Array.isArray(res) ? res : []);
      } catch {
        setMyCommunities([]);
      }
    })();
  }, [isAuthenticated]);

  // Trends members are talking about, woven into the feed to lead people to Explore
  const [trendActivity, setTrendActivity] = useState<TrendActivity[]>([]);
  const loadTrendActivity = () => {
    if (!isAuthenticated) {
      setTrendActivity([]);
      return;
    }
    apiRequest<TrendActivity[]>('/trends/activity?limit=6')
      .then((res) => setTrendActivity(Array.isArray(res) ? res : []))
      .catch(() => {});
  };
  useEffect(loadTrendActivity, [isAuthenticated]);

  // iPhone resumes the home-screen app instead of reloading it: pull fresh
  // posts when she comes back, and gently while she is reading.
  // Story conversations from Explore refresh with them, so a new comment shows up too.
  useRefreshOnReturn(
    () => {
      loadFeed(true);
      loadTrendActivity();
    },
    { intervalMs: 30_000 },
  );

  const handleComposeClick = () => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    setIsComposeOpen(true);
  };

  // Pink dot on Messages while a chat has an unopened message
  const unreadChats = useUnreadMessages();

  const handleOpenDMs = (recipientId?: string) => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    if (recipientId) {
      router.push(`/messages?user=${recipientId}`);
    } else {
      router.push('/messages');
    }
  };

  const handlePostCreated = (newPost: Post) => {
    if (newPost && newPost.id) {
      setPosts((prev) => [newPost, ...prev.filter((p) => p && p.id !== newPost.id)]);
    } else {
      loadFeed();
    }
  };

  const handleNoteProposed = (newNote: CommunityNote) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === newNote.postId) {
          return {
            ...p,
            communityNotes: [...(p.communityNotes || []), newNote],
          };
        }
        return p;
      })
    );
  };

  const handleRatingSubmitted = (updatedNote: CommunityNote) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.communityNotes && p.communityNotes.some((n) => n.id === updatedNote.id)) {
          return {
            ...p,
            communityNotes: p.communityNotes.map((n) =>
              n.id === updatedNote.id ? updatedNote : n
            ),
          };
        }
        return p;
      })
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex justify-center">
      {/* Modals Suite */}
      <AuthModal />
      <ProfileModal />
      <AccountSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSignOut={logout}
      />
      <CreatePostModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onPostCreated={handlePostCreated}
        communityId={activeCommunityId || undefined}
      />
      <ProposeNoteModal
        isOpen={Boolean(proposePost)}
        onClose={() => setProposePost(null)}
        post={proposePost}
        onNoteProposed={handleNoteProposed}
      />
      <NoteRatingModal
        isOpen={Boolean(rateNote)}
        onClose={() => setRateNote(null)}
        note={rateNote}
        onRatingSubmitted={handleRatingSubmitted}
      />
      <ReviewQueueModal
        isOpen={isReviewQueueOpen}
        onClose={() => setIsReviewQueueOpen(false)}
        onOpenRating={(n) => setRateNote(n)}
      />
      <DiscussionThreadModal
        post={activeThreadPost}
        isOpen={Boolean(activeThreadPost)}
        onClose={() => setActiveThreadPost(null)}
        onPostUpdated={(updated) => {
          setActiveThreadPost(updated);
          setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        }}
        onOpenNotesQueue={() => setIsReviewQueueOpen(true)}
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

      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />

      {/* X-like shell: left sidebar + centered feed + right rail on desktop */}
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
          <BrandLogo variant="header" />

          <div className="flex items-center space-x-1">
            <Link
              href="/search"
              className="p-1.5 text-stone-600 hover:text-[#5B103F] hover:bg-[#FAF7F5] rounded-full transition-colors"
              aria-label="Search sisters"
            >
              <Search className="w-5 h-5 text-stone-700" />
            </Link>

            <Link
              href="/challenge"
              className="p-1.5 text-stone-600 hover:text-[#5B103F] hover:bg-[#FAF7F5] rounded-full transition-colors relative"
              aria-label="December Challenge"
            >
              <Trophy className="w-5 h-5 text-stone-700" />
              {/* Pink dot while today's challenge task is still to do */}
              {challengeDot && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#FE6CC5] ring-2 ring-white" />
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsNotificationOpen(true)}
              className="p-1.5 text-stone-600 hover:text-[#5B103F] hover:bg-[#FAF7F5] rounded-full transition-colors relative"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5 text-stone-700" />
              {/* Pink dot only when there is something unread */}
              {unreadNotifications > 0 && (
                <span className="flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[#FE6CC5] text-white text-[9px] font-bold absolute top-0.5 right-0.5 ring-2 ring-white">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Heading: Your Feed */}
        <div className="px-5 pt-4 pb-2">
          <h1 className="font-sans font-bold text-2xl sm:text-3xl text-[#1A1A1A] tracking-tight">
            {activeCommunityId
              ? (myCommunities.find((c) => c.id === activeCommunityId)?.name || 'Community')
              : 'Your feed'}
          </h1>
        </div>

        {/* Two tabs: For you, and Communities (which opens My Communities) */}
        <div className="flex items-center space-x-2 px-5 py-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveCommunityId(null)}
            className={`px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap transition-all ${
              !activeCommunityId
                ? 'bg-[#FE6CC5] text-white font-bold shadow-sm'
                : 'bg-[#FAF5F0] text-stone-700 hover:bg-[#F2ECE6] border border-[#EBE5DF]'
            }`}
          >
            For you
          </button>
          {/* Opens the Communities screen on the ones she has joined */}
          <Link
            href="/communities?tab=mine"
            className="px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap bg-[#FAF5F0] text-stone-700 hover:bg-[#F2ECE6] border border-[#EBE5DF] flex items-center space-x-1 transition-colors"
          >
            <UsersIcon className="w-3.5 h-3.5" />
            <span>Communities</span>
          </Link>
        </div>

        {/* Quick Compose Bar */}
        <div className="px-5 py-3">
          <div
            onClick={handleComposeClick}
            className="w-full bg-[#FAF5F0] hover:bg-[#F2ECE6] border border-[#EBE5DF] rounded-full px-4 py-2.5 flex items-center justify-between cursor-pointer transition-colors shadow-sm"
          >
            <span className="text-xs text-stone-400">
              What&apos;s on your mind today?
            </span>
            <Pencil className="w-4 h-4 text-stone-400" />
          </div>
        </div>

        {/* Feed Posts */}
        <div className="px-4 py-2 space-y-4">
          {loading ? (
            <BunnyLoader label="Bunny is gathering community discussions…" />
          ) : posts.length === 0 ? (
            <div className="py-16 px-4 text-center flex flex-col items-center justify-center space-y-3 bg-[#FAF7F5] rounded-3xl border border-[#EBE5DF] my-4">
              <div className="w-12 h-12 rounded-full bg-[#FFF0F7] flex items-center justify-center text-xl text-[#FE6CC5]">
                🌸
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-base font-bold text-[#2C2623]">
                  The community is quiet right now
                </h3>
                <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                  This is your gentle space to share honest posts, ask questions, or just say hello.
                </p>
              </div>
              <button
                type="button"
                onClick={handleComposeClick}
                className="mt-2 px-5 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white font-semibold text-xs transition-colors shadow-sm"
              >
                Create first post
              </button>
            </div>
          ) : (
            posts.filter((p): p is Post => Boolean(p && p.id)).map((post, index) => (
              <React.Fragment key={post.id}>
              {/* Trend conversations, woven into the feed: after the 2nd post, then every 5 posts */}
              {trendActivity.length > 0 && (index === 2 || (index > 2 && (index - 2) % 5 === 0)) && (
                <TrendActivityCard activity={trendActivity[Math.floor((index - 2) / 5) % trendActivity.length]} />
              )}
              <PostCard
                post={post}
                onPostUpdated={(updated) => {
                  setPosts(posts.map((p) => (p.id === updated.id ? updated : p)));
                }}
                onDeletePost={(postId) => {
                  setPosts((prev) => prev.filter((p) => p.id !== postId));
                }}
                onOpenProposeNote={(p) => setProposePost(p)}
                onOpenRateNote={(n) => setRateNote(n)}
                onOpenThread={(p) => setActiveThreadPost(p)}
                onOpenDirectMessage={(rId) => handleOpenDMs(rId)}
                onOpenReport={(p) => setReportPost(p)}
                onOpenBlock={(id, name) => setBlockSister({ id, name })}
              />
              </React.Fragment>
            ))
          )}
          {/* A short feed (one or two posts) still shows the latest story conversation, at the end */}
          {!loading && trendActivity.length > 0 && posts.length > 0 && posts.length < 3 && (
            <TrendActivityCard activity={trendActivity[0]} />
          )}
          {!loading && posts.length > 0 && isAuthenticated && (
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

        {/* Footer Links */}
        <footer className="mt-8 pt-6 pb-4 border-t border-[#EBE5DF] text-center space-y-2 px-4">
          <div className="flex items-center justify-center space-x-3 text-xs text-stone-500 font-medium">
            <Link href="/guidelines" className="hover:text-[#FE6CC5]">
              Guidelines
            </Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-[#FE6CC5]">
              Terms
            </Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-[#FE6CC5]">
              Privacy
            </Link>
          </div>
          <p className="text-[11px] text-stone-400">
            &copy; 2026 Ease &amp; Bloom.
          </p>
        </footer>
      </div>

      {/* Fixed Bottom Navigation Bar (mobile; desktop uses AppSidebar) */}
      {/* Opaque, layer-promoted bar: a blurred/translucent fixed footer repaints
          against scrolling content and visibly drifts on iOS/Android. */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#EBE5DF] transform-gpu pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="max-w-lg mx-auto flex items-center justify-around py-2 px-3 relative">
          {/* Home */}
          <button
            type="button"
            onClick={() => {
              setActiveCommunityId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex flex-col items-center space-y-1 text-[#FE6CC5]"
          >
            <HomeIcon className="w-5 h-5 stroke-[2.5]" />
            <span className="text-[10px] font-bold">Home</span>
          </button>

          {/* Explore — real discovery page now (X-style trending) */}
          <button
            type="button"
            onClick={() => router.push('/explore')}
            className="flex flex-col items-center space-y-1 text-stone-500 hover:text-[#5B103F] transition-colors"
          >
            <Compass className="w-5 h-5" />
            <span className="text-[10px] font-medium">Explore</span>
          </button>

          {/* Floating Center Action Button (+) */}
          <div className="relative -top-5">
            <button
              type="button"
              onClick={handleComposeClick}
              className="w-12 h-12 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] active:scale-95 text-white flex items-center justify-center shadow-lg shadow-[#FE6CC5]/40 transition-all"
              aria-label="Create Post"
            >
              <Plus className="w-6 h-6 stroke-[3]" />
            </button>
          </div>

          {/* Messages */}
          <button
            type="button"
            onClick={() => handleOpenDMs()}
            className="flex flex-col items-center space-y-1 text-stone-500 hover:text-[#5B103F] transition-colors"
          >
            <span className="relative">
              <MessageCircle className="w-5 h-5" />
              {unreadChats > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#FE6CC5] ring-2 ring-white"
                  aria-label={`${unreadChats} unread chat${unreadChats === 1 ? '' : 's'}`}
                />
              )}
            </span>
            <span className="text-[10px] font-medium">Messages</span>
          </button>

          {/* Profile */}
          <button
            type="button"
            onClick={isAuthenticated ? openProfileModal : () => openAuthModal('login')}
            className="flex flex-col items-center space-y-1 text-stone-500 hover:text-[#5B103F] transition-colors"
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[10px] font-medium">
              {isAuthenticated ? 'Profile' : 'Sign In'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
