'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  MessageCircle,
  Share2,
  Pencil,
  CalendarDays,
  FileText,
  EyeOff,
  MoreHorizontal,
  Flag,
  UserX,
  VolumeX,
  Volume2,
} from 'lucide-react';
import { ReportContentModal, BlockSisterModal, MuteSisterModal } from '@/components/modals/SafetyModals';
import { useAuthStore } from '@/lib/auth-store';
import { apiRequest } from '@/lib/api';
import { ModBadge } from '@/components/ui/ModBadge';
import { toast } from '@/components/ui/Toast';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { timeAgo } from '@/lib/time';
import { Post } from '@/lib/types';
import PostCard from '@/components/feed/PostCard';
import { useShare } from '@/components/share/ShareSheet';
import { DiscussionThreadModal } from '@/components/feed/DiscussionThreadModal';
import { useBodyScrollLock } from '../../../lib/useBodyScrollLock';
import { BunnyLoader } from '../../../components/ui/BunnyLoader';

interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  role?: string;
  joinedAt: string;
}

interface FollowStatus {
  isFollowing: boolean;
  isSelf: boolean;
  /** I asked and she hasn't accepted */
  isRequested?: boolean;
  /** She asked to follow me */
  hasRequestedYou?: boolean;
  /** We follow each other, so we can message */
  isMutual?: boolean;
}

interface ProfileReply {
  id: string;
  postId: string;
  content: string;
  isAnonymous: boolean;
  createdAt: string;
  author: { displayName: string; username: string; avatarUrl?: string | null };
  replyingTo: {
    postId: string;
    displayName: string;
    username: string | null;
    excerpt: string;
  };
}

type ProfileTab = 'posts' | 'replies';

export default function PublicProfilePage() {
  const router = useRouter();
  const params = useParams();
  const username = String(params?.username || '').toLowerCase();
  const { isAuthenticated, isReady, openAuthModal, openProfileModal } = useAuthStore();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [followStatus, setFollowStatus] = useState<FollowStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  /** Undoing a follow or request always asks first, so a stray tap can't do it */
  const [confirmUndo, setConfirmUndo] = useState(false);
  // Safety: did I block/mute her, or did she block me?
  const [safety, setSafety] = useState({ isBlocked: false, hasBlockedYou: false, isMuted: false });
  const [menuOpen, setMenuOpen] = useState(false);
  // Freeze the page behind this screen's pop-ups so it doesn't move
  useBodyScrollLock(menuOpen || Boolean(confirmUndo));
  const [safetySheet, setSafetySheet] = useState<'report' | 'block' | 'mute' | null>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>('posts');
  const [posts, setPosts] = useState<Post[]>([]);
  const [replies, setReplies] = useState<ProfileReply[] | null>(null);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [threadPost, setThreadPost] = useState<Post | null>(null);

  // Profile and posts are public so shared links open for everyone.
  // Follow state and safety flags only load for signed-in sisters.
  useEffect(() => {
    if (!username) return;
    // Wait until the saved sign-in has been restored before loading, so we
    // don't fetch twice or miss the member-only extras.
    if (!isReady) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setReplies(null);
      try {
        const data = await apiRequest<PublicProfile>(`/users/${encodeURIComponent(username)}`);
        const [status, userPosts, flags] = await Promise.all([
          isAuthenticated
            ? apiRequest<FollowStatus>(`/users/${data.userId}/follow-status`).catch(() => null)
            : Promise.resolve(null),
          apiRequest<Post[]>(`/posts/by/${data.userId}`).catch(() => []),
          isAuthenticated
            ? apiRequest<typeof safety>(`/safety/with/${data.userId}`).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setProfile(data);
        setFollowStatus(status);
        setSafety(flags || { isBlocked: false, hasBlockedYou: false, isMuted: false });
        setPosts(Array.isArray(userPosts) ? userPosts : []);
      } catch (err: any) {
        if (!cancelled) toast(err.message || 'Could not load this member.', 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username, isAuthenticated, isReady]);

  // Replies load the first time the tab is opened
  useEffect(() => {
    if (activeTab !== 'replies' || !profile || replies !== null) return;
    setLoadingReplies(true);
    apiRequest<ProfileReply[]>(`/posts/replies/by/${profile.userId}`)
      .then((data) => setReplies(Array.isArray(data) ? data : []))
      .catch(() => setReplies([]))
      .finally(() => setLoadingReplies(false));
  }, [activeTab, profile, replies]);

  /** Follow sends a request; tapping again takes it back (or unfollows) */
  const handleToggleFollow = async () => {
    if (!isAuthenticated || !profile) {
      openAuthModal('register');
      return;
    }
    const before = followStatus;
    setToggling(true);
    try {
      const res = await apiRequest<FollowStatus>(`/users/${profile.userId}/follow`, {
        method: 'POST',
      });
      setFollowStatus({ ...res, isSelf: false });
      if (res.isMutual && !before?.isMutual) {
        toast(`You and ${profile.displayName} are connected`, 'success');
      } else if (res.isRequested) {
        toast(`Request sent to ${profile.displayName}`, 'success');
      } else if (before?.isRequested) {
        toast('Request taken back', 'success');
      } else if (!res.isFollowing) {
        toast('Unfollowed', 'success');
      }
    } catch (err: any) {
      toast(err.message || 'Could not update follow.', 'error');
    } finally {
      setToggling(false);
    }
  };

  /** Answer her request to follow me */
  const answerRequest = async (accept: boolean) => {
    if (!profile) return;
    setToggling(true);
    try {
      await apiRequest(`/users/${profile.userId}/follow-request/${accept ? 'accept' : 'decline'}`, {
        method: 'POST',
      });
      const fresh = await apiRequest<FollowStatus>(`/users/${profile.userId}/follow-status`);
      setFollowStatus(fresh);
      if (accept) toast(`You and ${profile.displayName} are connected`, 'success');
    } catch (err: any) {
      toast(err.message || 'Could not update right now.', 'error');
    } finally {
      setToggling(false);
    }
  };

  const sendMessage = () => {
    if (!isAuthenticated || !profile) {
      openAuthModal('register');
      return;
    }
    // The messages page opens the chat (or explains she needs to accept first)
    router.push(`/messages?user=${profile.userId}`);
  };

  const { share, sheet: shareSheet } = useShare();
  const shareProfile = () => {
    if (!profile) return;
    share({
      url: `${window.location.origin}/u/${encodeURIComponent(profile.username)}`,
      title: `${profile.displayName} on Ease & Bloom`,
      text: `Find ${profile.displayName} on Ease & Bloom`,
    });
  };

  const openReplyThread = async (postId: string) => {
    try {
      const post = await apiRequest<Post>(`/posts/${postId}`);
      setThreadPost(post);
    } catch (err: any) {
      toast(err.message || 'Could not open this conversation.', 'error');
    }
  };

  const isSelf = Boolean(followStatus?.isSelf);
  const isBlockedPair = !isSelf && (safety.isBlocked || safety.hasBlockedYou);

  /** Unblock or unmute from this page */
  const undoSafety = async (what: 'block' | 'mute') => {
    if (!profile) return;
    setMenuOpen(false);
    try {
      await apiRequest(`/safety/${what}/${profile.userId}`, { method: 'DELETE' });
      if (what === 'block') {
        setSafety((f) => ({ ...f, isBlocked: false }));
        const [userPosts, status] = await Promise.all([
          apiRequest<Post[]>(`/posts/by/${profile.userId}`).catch(() => []),
          apiRequest<FollowStatus>(`/users/${profile.userId}/follow-status`).catch(() => null),
        ]);
        setPosts(Array.isArray(userPosts) ? userPosts : []);
        if (status) setFollowStatus(status);
        toast(`You unblocked ${profile.displayName}.`, 'success');
      } else {
        setSafety((f) => ({ ...f, isMuted: false }));
        toast(`You unmuted ${profile.displayName}.`, 'success');
      }
    } catch (err: any) {
      toast(err.message || 'Could not update right now.', 'error');
    }
  };
  const isFollowing = Boolean(followStatus?.isFollowing);
  const isRequested = Boolean(followStatus?.isRequested);
  const hasRequestedYou = Boolean(followStatus?.hasRequestedYou);

  const tabs: { key: ProfileTab; label: string; icon: React.ReactNode }[] = [
    { key: 'posts', label: 'Posts', icon: <FileText className="w-4 h-4" /> },
    { key: 'replies', label: 'Replies', icon: <MessageCircle className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col">
      <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Link
            href="/"
            className="p-1.5 text-stone-600 hover:text-stone-900 rounded-full hover:bg-stone-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <BrandLogo variant="header" />
        </div>
        {profile && isAuthenticated && !isSelf && (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="p-2 text-stone-600 hover:text-stone-900 rounded-full hover:bg-stone-100 transition-colors"
            aria-label="More options"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        )}
      </header>

      <main className="flex-1 w-full max-w-2xl sm:max-w-lg mx-auto bg-white min-h-screen border-x border-[#EBE5DF] shadow-sm pb-24">
        {loading || !isReady ? (
          <BunnyLoader label="Bunny is hopping to her profile…" />
        ) : !profile ? (
          <div className="py-16 text-center space-y-2">
            <h2 className="text-sm font-bold text-[#2C2623]">Member not found</h2>
            <p className="text-xs text-stone-500">
              She may have changed her username or deleted her account.
            </p>
          </div>
        ) : (
          <>
            {/* Banner */}
            <div className="h-32 sm:h-36 w-full bg-gradient-to-br from-[#FE6CC5] via-[#F9A8C9] to-[#FFF0F7]" />

            <div className="px-4">
              {/* Overlapping avatar */}
              <div className="relative -mt-12 mb-3 w-24 h-24">
                <div className="w-24 h-24 rounded-full overflow-hidden bg-[#FFF0F7] border-4 border-white shadow-sm">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center text-3xl font-serif font-bold text-[#5B103F]">
                      {profile.displayName.charAt(0)}
                    </span>
                  )}
                </div>
              </div>

              {/* Name, @handle, bio, joined */}
              <h1 className="flex items-center gap-1.5 font-serif text-xl font-bold text-[#2C2623]">
                {profile.displayName}
                <ModBadge role={profile.role} className="font-sans" />
              </h1>
              <p className="text-xs text-stone-500 font-medium">@{profile.username}</p>
              {profile.bio && (
                <p className="text-sm text-stone-700 pt-2 leading-relaxed whitespace-pre-line">
                  {profile.bio}
                </p>
              )}
              <p className="flex items-center gap-1.5 text-xs text-stone-400 pt-2">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>
                  Joined{' '}
                  {profile.joinedAt
                    ? new Date(profile.joinedAt).toLocaleDateString(undefined, {
                        month: 'long',
                        year: 'numeric',
                      })
                    : 'recently'}
                </span>
              </p>

              {/* She asked to follow me */}
              {!isSelf && hasRequestedYou && (
                <div className="mt-4 p-3 rounded-2xl bg-[#FFF9FC] border border-[#FCE7F3] space-y-2.5">
                  <p className="text-xs font-semibold text-[#2C2623]">
                    {profile.displayName} wants to follow you
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={toggling}
                      onClick={() => answerRequest(true)}
                      className="py-2 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={toggling}
                      onClick={() => answerRequest(false)}
                      className="py-2 rounded-full border border-stone-200 bg-white text-stone-500 hover:bg-stone-50 text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      Not now
                    </button>
                  </div>
                </div>
              )}

              {/* Blocked either way: no follow or message buttons */}
              {!isSelf && (safety.isBlocked || safety.hasBlockedYou) ? (
                <div className="mt-4 mb-4 p-4 rounded-2xl bg-[#FAF7F5] border border-[#EBE5DF] space-y-3">
                  <p className="text-sm font-semibold text-[#2C2623]">
                    {safety.isBlocked
                      ? `You blocked ${profile.displayName}`
                      : `You can't follow or message ${profile.displayName}`}
                  </p>
                  {safety.isBlocked && (
                    <>
                      <p className="text-xs text-stone-500">You can&apos;t see each other&apos;s posts, follow or message.</p>
                      <button
                        type="button"
                        onClick={() => undoSafety('block')}
                        className="px-5 py-2 rounded-full border border-[#EBE5DF] bg-white text-[#2C2623] text-xs font-bold hover:bg-[#FAF5F0]"
                      >
                        Unblock
                      </button>
                    </>
                  )}
                </div>
              ) : !isAuthenticated ? (
                /* Visitors: they can read, and are invited to join. */
                <div className="mt-4 mb-4 p-4 rounded-2xl bg-[#FFF0F7] border border-[#FCE7F3] space-y-2.5">
                  <p className="text-sm font-bold text-[#5B103F]">
                    Join Ease &amp; Bloom to connect with {profile.displayName}
                  </p>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    You can read her posts here. Create a free account to follow her, send a message,
                    and join the community.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => openAuthModal('register')}
                      className="py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold transition-colors"
                    >
                      Create account
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="py-2.5 rounded-full border border-[#EBE5DF] bg-white text-[#2C2623] text-xs font-bold hover:bg-[#FAF7F5] transition-colors"
                    >
                      Sign in
                    </button>
                  </div>
                </div>
              ) : (
              <>
              {/* Two equal buttons, X-style */}
              <div className="grid grid-cols-2 gap-3 pt-4 pb-4">
                {isSelf ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openProfileModal()}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-full border border-[#EBE5DF] bg-white text-[#2C2623] text-sm font-bold hover:bg-[#FAF7F5] transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Edit profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={shareProfile}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#2C2623] hover:bg-[#5B103F] text-white text-sm font-bold transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={sendMessage}
                      className="py-2.5 rounded-full border border-[#EBE5DF] bg-white text-[#2C2623] text-sm font-bold hover:bg-[#FAF7F5] transition-colors"
                    >
                      Message
                    </button>
                    <button
                      type="button"
                      disabled={toggling}
                      onClick={() => (isFollowing || isRequested ? setConfirmUndo(true) : handleToggleFollow())}
                      className={`py-2.5 rounded-full text-sm font-bold transition-colors disabled:opacity-50 ${
                        isFollowing || isRequested
                          ? 'border border-[#EBE5DF] bg-white text-[#2C2623] hover:border-rose-300 hover:text-rose-600'
                          : 'bg-[#2C2623] hover:bg-[#5B103F] text-white'
                      }`}
                    >
                      {isFollowing ? 'Following' : isRequested ? 'Requested' : 'Follow'}
                    </button>
                  </>
                )}
              </div>
              </>
              )}
            </div>

            {/* Tabs: Posts / Replies */}
            <div className="border-b border-[#EBE5DF] flex">
              {tabs.map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex-1 py-3 flex items-center justify-center gap-1.5 text-sm transition-colors relative ${
                      active ? 'font-bold text-[#2C2623]' : 'text-stone-400 hover:text-stone-600'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {active && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 rounded-full bg-[#FE6CC5]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Posts tab */}
            {activeTab === 'posts' &&
              (posts.length === 0 ? (
                <EmptyState
                  title={isBlockedPair ? 'Posts are hidden' : isSelf ? 'Share your first post' : 'No posts yet'}
                  body={
                    isBlockedPair
                      ? 'Blocked accounts can’t see each other’s posts.'
                      : isSelf
                        ? 'When you post from the home feed, it will appear here.'
                        : `${profile.displayName} hasn't posted yet.`
                  }
                />
              ) : (
                <div className="p-3 space-y-3">
                  {posts.map((post) => (
                    <div key={post.id}>
                      {/* Only she sees her anonymous posts here */}
                      {isSelf && post.isAnonymous && (
                        <p className="flex items-center gap-1 text-[10px] text-stone-400 px-2 pb-1">
                          <EyeOff className="w-3 h-3" />
                          Posted anonymously · only you can see it here
                        </p>
                      )}
                      <PostCard
                        post={post}
                        onPostUpdated={(updated) =>
                          setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                        }
                        onDeletePost={(postId) =>
                          setPosts((prev) => prev.filter((p) => p.id !== postId))
                        }
                        onOpenThread={(p) => setThreadPost(p)}
                        onOpenDirectMessage={(id) => router.push(`/messages?user=${id}`)}
                      />
                    </div>
                  ))}
                </div>
              ))}

            {/* Replies tab */}
            {activeTab === 'replies' &&
              (loadingReplies || replies === null ? (
                <BunnyLoader compact label="Bunny is fetching replies…" />
              ) : replies.length === 0 ? (
                <EmptyState
                  title={isBlockedPair ? 'Replies are hidden' : 'No replies yet'}
                  body={
                    isBlockedPair
                      ? 'Blocked accounts can’t see each other’s replies.'
                      : isSelf
                      ? 'When you reply to a post, it will appear here.'
                      : `When ${profile.displayName} replies to a post, it will appear here.`
                  }
                />
              ) : (
                <div className="divide-y divide-[#F7F4F0]">
                  {replies.map((reply) => (
                    <button
                      key={reply.id}
                      type="button"
                      onClick={() => openReplyThread(reply.replyingTo.postId)}
                      className="w-full text-left px-4 py-3.5 hover:bg-[#FAF7F5] transition-colors flex gap-3"
                    >
                      <div className="w-9 h-9 rounded-full overflow-hidden bg-[#FFF0F7] shrink-0 flex items-center justify-center text-xs font-bold text-[#5B103F]">
                        {reply.author.avatarUrl ? (
                          <img src={reply.author.avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          reply.author.displayName.charAt(0)
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs text-stone-400 truncate">
                          <span className="font-bold text-[#2C2623]">{reply.author.displayName}</span>
                          {' · '}
                          {timeAgo(reply.createdAt)}
                        </p>
                        {isSelf && reply.isAnonymous && (
                          <p className="flex items-center gap-1 text-[10px] text-stone-400">
                            <EyeOff className="w-3 h-3" />
                            Replied anonymously · only you can see it here
                          </p>
                        )}
                        <p className="text-xs text-stone-400">
                          Replying to{' '}
                          <span className="text-[#C2185B] font-medium">
                            {reply.replyingTo.username
                              ? `@${reply.replyingTo.username}`
                              : 'an anonymous post'}
                          </span>
                        </p>
                        <p className="text-sm text-[#2C2623] leading-relaxed whitespace-pre-line break-words">
                          {reply.content}
                        </p>
                        <div className="mt-1.5 p-2.5 rounded-xl border border-[#EBE5DF] bg-[#FAF7F5]">
                          <p className="text-[11px] font-bold text-[#2C2623]">
                            {reply.replyingTo.displayName}
                          </p>
                          <p className="text-[11px] text-stone-500 leading-snug line-clamp-2">
                            {reply.replyingTo.excerpt}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
          </>
        )}
      </main>

      {/* ⋯ menu: mute, block, report */}
      {menuOpen && profile && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-1 shadow-2xl animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-3 sm:hidden" />
            {!safety.hasBlockedYou && (
              <button
                type="button"
                onClick={() => (safety.isMuted ? undoSafety('mute') : (setMenuOpen(false), setSafetySheet('mute')))}
                className="w-full flex items-center gap-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left"
              >
                <span className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600">
                  {safety.isMuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </span>
                <span className="text-xs font-bold text-[#2C2623]">
                  {safety.isMuted ? `Unmute @${profile.username}` : `Mute @${profile.username}`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => (safety.isBlocked ? undoSafety('block') : (setMenuOpen(false), setSafetySheet('block')))}
              className="w-full flex items-center gap-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left"
            >
              <span className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600">
                <UserX className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-[#2C2623]">
                {safety.isBlocked ? `Unblock @${profile.username}` : `Block @${profile.username}`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setSafetySheet('report');
              }}
              className="w-full flex items-center gap-3 p-3 hover:bg-rose-50 rounded-2xl text-left"
            >
              <span className="w-9 h-9 rounded-full bg-rose-50 flex items-center justify-center text-[#D12B58]">
                <Flag className="w-4 h-4" />
              </span>
              <span className="text-xs font-bold text-[#D12B58]">Report @{profile.username}</span>
            </button>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="w-full py-3 bg-[#FAF5F0] hover:bg-[#EFE8E1] text-stone-700 text-xs font-bold rounded-full"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <ReportContentModal
        isOpen={safetySheet === 'report'}
        onClose={() => setSafetySheet(null)}
        targetType="user"
        targetId={profile?.userId}
        authorDisplayName={profile?.displayName}
      />
      <BlockSisterModal
        isOpen={safetySheet === 'block'}
        onClose={() => setSafetySheet(null)}
        targetUserId={profile?.userId}
        targetDisplayName={profile?.displayName}
        onBlocked={() => {
          setSafety((f) => ({ ...f, isBlocked: true }));
          setPosts([]);
          setReplies([]);
          setFollowStatus((f) => (f ? { ...f, isFollowing: false, isRequested: false, hasRequestedYou: false, isMutual: false } : f));
        }}
      />
      <MuteSisterModal
        isOpen={safetySheet === 'mute'}
        onClose={() => setSafetySheet(null)}
        targetUserId={profile?.userId}
        username={profile?.username}
        onMuted={() => setSafety((f) => ({ ...f, isMuted: true }))}
      />

      {shareSheet}

      <DiscussionThreadModal
        post={threadPost}
        isOpen={Boolean(threadPost)}
        onClose={() => setThreadPost(null)}
        onPostUpdated={(updated) => {
          setThreadPost(updated);
          setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        }}
      />

      {/* Confirm before taking back a request or unfollowing */}
      {confirmUndo && profile && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={() => setConfirmUndo(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center space-y-1.5">
              <p className="text-base font-bold text-[#2C2623]">
                {isRequested ? 'Take back your request?' : `Unfollow ${profile.displayName}?`}
              </p>
              <p className="text-xs text-stone-500">
                {isRequested
                  ? `${profile.displayName} won't see your request any more.`
                  : 'You can follow her again anytime.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmUndo(false)}
                className="py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
              >
                {isRequested ? 'Keep request' : 'Stay'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmUndo(false);
                  handleToggleFollow();
                }}
                className="py-2.5 rounded-full border border-[#EBE5DF] bg-white text-stone-600 text-sm font-bold hover:bg-[#FAF7F5] transition-colors"
              >
                {isRequested ? 'Take back' : 'Unfollow'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="py-10 px-4 text-center text-stone-400 space-y-2">
      <p className="text-xs font-bold text-[#2C2623]">{title}</p>
      <p className="text-[11px] text-stone-500 max-w-[240px] mx-auto">{body}</p>
    </div>
  );
}
