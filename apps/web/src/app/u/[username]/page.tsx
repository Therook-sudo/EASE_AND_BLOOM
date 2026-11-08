'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  MessageCircle,
  UserPlus,
  UserCheck,
  Share2,
  Pencil,
  Heart,
} from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { apiRequest } from '@/lib/api';
import { toast } from '@/components/ui/Toast';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { timeAgo } from '@/lib/time';

interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  joinedAt: string;
  stats: {
    posts: number;
    followers: number;
    following: number;
    likesReceived?: number;
  };
}

interface FollowStatus {
  isFollowing: boolean;
  isFollowedBy: boolean;
  isMutual: boolean;
  isSelf: boolean;
}

interface FollowCard {
  userId: string;
  username: string;
  displayName: string;
  bio?: string;
  avatarUrl?: string | null;
  isMe: boolean;
}

type FollowViewer = 'followers' | 'following' | null;

export default function PublicProfilePage() {
  const router = useRouter();
  const params = useParams();
  const username = String(params?.username || '').toLowerCase();
  const { isAuthenticated, openAuthModal, openProfileModal } = useAuthStore();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [followStatus, setFollowStatus] = useState<FollowStatus | null>(null);
  const [profilePosts, setProfilePosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [followViewer, setFollowViewer] = useState<FollowViewer>(null);
  const [followCards, setFollowCards] = useState<FollowCard[]>([]);
  const [loadingCards, setLoadingCards] = useState(false);

  useEffect(() => {
    if (!username) return;
    (async () => {
      setLoading(true);
      try {
        const data = await apiRequest<PublicProfile>(`/users/${encodeURIComponent(username)}`);
        setProfile(data);

        if (isAuthenticated && data.userId) {
          const status = await apiRequest<FollowStatus>(`/users/${data.userId}/follow-status`);
          setFollowStatus(status);
          try {
            const posts = await apiRequest<any[]>(`/posts/by/${data.userId}`);
            setProfilePosts(Array.isArray(posts) ? posts : []);
          } catch {
            setProfilePosts([]);
          }
        }
      } catch (err: any) {
        toast(err.message || 'Could not load this member.', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, [username, isAuthenticated]);

  const openFollowViewer = async (kind: Exclude<FollowViewer, null>) => {
    if (!profile) return;
    setFollowViewer(kind);
    setLoadingCards(true);
    setFollowCards([]);
    try {
      const cards = await apiRequest<FollowCard[]>(`/users/${profile.userId}/${kind}`);
      setFollowCards(Array.isArray(cards) ? cards : []);
    } catch {
      // Viewer stays open with an empty-state message
      setFollowCards([]);
    } finally {
      setLoadingCards(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!isAuthenticated || !profile) {
      openAuthModal('register');
      return;
    }
    setToggling(true);
    try {
      const res = await apiRequest<any>(`/users/${profile.userId}/follow`, { method: 'POST' });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                followers: prev.stats.followers + (res.isFollowing ? 1 : -1),
              },
            }
          : prev,
      );
      setFollowStatus({
        isFollowing: res.isFollowing,
        isFollowedBy: res.isFollowedBy,
        isMutual: res.isMutual,
        isSelf: false,
      });
      toast(res.isFollowing ? `You follow ${profile.displayName} 🌷` : 'Unfollowed', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not update follow.', 'error');
    } finally {
      setToggling(false);
    }
  };

  const sendMessage = async () => {
    if (!isAuthenticated || !profile) {
      openAuthModal('register');
      return;
    }
    try {
      await apiRequest('/dms/conversations', {
        method: 'POST',
        body: JSON.stringify({ recipientId: profile.userId }),
      });
      router.push(`/messages?user=${profile.userId}`);
    } catch (err: any) {
      toast(err.message || 'Unable to start a conversation.', 'error');
    }
  };

  const shareProfile = async () => {
    try {
      const shareUrl =
        typeof window !== 'undefined' ? window.location.href : `/?profile=${profile?.username}`;
      if (navigator.share) {
        await navigator.share({ title: `${profile?.displayName} on Ease & Bloom`, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        toast('Profile link copied 🌸', 'success');
      }
    } catch {
      toast('Could not share the profile.', 'error');
    }
  };

  const isSelf = Boolean(followStatus?.isSelf);
  const isFollowing = Boolean(followStatus?.isFollowing);
  const isFollowedBy = Boolean(followStatus?.isFollowedBy);

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Link
            href="/"
            className="p-1.5 text-stone-600 hover:text-stone-900 rounded-full hover:bg-stone-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <BrandLogo variant="header" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl sm:max-w-lg mx-auto bg-white min-h-screen border-x border-[#EBE5DF] shadow-sm pb-24">
        {loading ? (
          <div className="py-16 text-center text-xs text-stone-400">Loading member…</div>
        ) : !profile ? (
          <div className="py-16 text-center space-y-2">
            <p className="text-base">🌸</p>
            <h2 className="text-sm font-bold text-[#2C2623]">Member not found</h2>
            <p className="text-xs text-stone-500">
              She may have changed her handle or the garden welcomed her elsewhere.
            </p>
          </div>
        ) : (
          <>
            {/* Twitter/X-style banner */}
            <div className="h-32 sm:h-36 w-full bg-gradient-to-br from-[#FE6CC5] via-[#F9A8C9] to-[#FFF0F7]" />

            <div className="px-4">
              {/* Overlapping avatar */}
              <div className="relative -mt-12 mb-2 w-24 h-24">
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
                <div className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-[#3D7858] text-white flex items-center justify-center text-sm shadow-md border-2 border-white">
                  🌿
                </div>
              </div>

              {/* Identity stack — name, @handle, bio, joined */}
              <h1 className="font-serif text-xl font-bold text-[#2C2623]">{profile.displayName}</h1>
              <p className="text-xs text-stone-500 font-medium">@{profile.username}</p>
              {profile.bio && (
                <p className="text-xs text-stone-700 max-w-sm pt-1.5 leading-relaxed">{profile.bio}</p>
              )}
              <p className="text-[11px] text-stone-400 pt-1.5">
                🌷 Member since{' '}
                {profile.joinedAt ? new Date(profile.joinedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'recently'}
              </p>

              {/* Following / Followers inline row — clickable, X-style */}
              <div className="flex items-center space-x-4 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => openFollowViewer('following')}
                  className="text-stone-600 hover:underline"
                >
                  <strong className="font-bold text-[#2C2623]">{profile.stats?.following ?? 0}</strong>{' '}
                  Following
                </button>
                <button
                  type="button"
                  onClick={() => openFollowViewer('followers')}
                  className="text-stone-600 hover:underline"
                >
                  <strong className="font-bold text-[#2C2623]">{profile.stats?.followers ?? 0}</strong>{' '}
                  Followers
                </button>
                {isFollowedBy && !isSelf && (
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-2 py-0.5">
                    Follows you
                  </span>
                )}
              </div>

              {/* Buttons row: Share/Edit (self) vs Follow/Message (others) */}
              <div className="flex items-center justify-end space-x-2.5 pt-3 pb-2 -mt-11 sm:-mt-12 pl-28">
                {isSelf ? (
                  <>
                    <button
                      type="button"
                      onClick={shareProfile}
                      className="flex items-center space-x-1.5 px-4 py-2 rounded-full border border-[#EBE5DF] bg-white text-[#2C2623] text-xs font-bold hover:bg-[#FAF7F5] transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openProfileModal()}
                      className="flex items-center space-x-1.5 px-4 py-2 rounded-full bg-[#2C2623] hover:bg-[#5B103F] text-white text-xs font-bold transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Profile</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={toggling}
                      onClick={handleToggleFollow}
                      className={`flex items-center space-x-1.5 px-5 py-2 rounded-full text-xs font-bold shadow-sm transition-all disabled:opacity-50 ${
                        isFollowing
                          ? 'border border-[#EBE5DF] bg-white text-[#2C2623] hover:border-rose-300 hover:text-rose-600'
                          : 'bg-[#2C2623] hover:bg-[#5B103F] text-white'
                      }`}
                    >
                      {isFollowing ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Following</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={sendMessage}
                      className="flex items-center space-x-1.5 px-5 py-2 rounded-full border border-[#FE6CC5] text-[#FE6CC5] text-xs font-bold hover:bg-[#FFF0F7] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Message</span>
                    </button>
                  </>
                )}
              </div>

              {/* Posts tab strip, X-style */}
              <div className="border-b border-[#EBE5DF] mt-2">
                <div className="flex">
                  <button
                    type="button"
                    className="flex-1 py-3 text-center text-xs font-bold text-[#2C2623] border-b-2 border-[#FE6CC5] relative"
                  >
                    Posts
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-1 rounded-full bg-[#FE6CC5]" />
                  </button>
                </div>
              </div>

              {/* Posts */}
              {profilePosts.length === 0 ? (
                <div className="py-10 px-4 text-center text-stone-400 space-y-2">
                  <p className="text-sm">🌱</p>
                  <p className="text-xs font-bold text-[#2C2623]">
                    {isSelf ? 'Share your first post' : 'No posts yet'}
                  </p>
                  <p className="text-[11px] text-stone-500 max-w-[220px] mx-auto">
                    {isSelf
                      ? 'When you post from the home feed, it will appear here.'
                      : `${profile.displayName}'s garden is still budding.`}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#F7F4F0]">
                  {profilePosts.map((p: any) => (
                    <div
                      key={p.id}
                      className="px-4 py-3.5 hover:bg-[#FAF7F5] transition-colors space-y-1.5"
                    >
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-[#FFF0F7] shrink-0 flex items-center justify-center text-xs font-bold text-[#5B103F]">
                          {(p.author?.isAnonymous ? 'A' : p.author?.displayName || 'S').charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#2C2623] truncate">
                            {p.author?.isAnonymous ? 'Anonymous Sister' : p.author?.displayName}
                            {p.author?.isAnonymous && (
                              <span className="ml-1 font-normal text-stone-400">· anonymous</span>
                            )}
                          </p>
                          <p className="text-[10px] text-stone-400">{timeAgo(p.createdAt)}</p>
                        </div>
                      </div>
                      <p className="text-xs text-[#2C2623] leading-relaxed whitespace-pre-line">
                        {p.content}
                      </p>
                      <p className="text-[10px] text-stone-400 flex items-center space-x-1">
                        <Heart className="w-3 h-3 text-[#FE6CC5]" />
                        <span>
                          {p.likesCount || 0} likes · {p.commentsCount || 0} comments
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Followers / Following viewer — IG/X-style list */}
      {followViewer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          onClick={() => setFollowViewer(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col max-h-[70vh] overflow-hidden animate-in fade-in duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-[#F0ECE7] text-center relative">
              <p className="text-sm font-bold text-[#2C2623]">
                {followViewer === 'followers' ? 'Followers' : 'Following'}
              </p>
              <p className="text-[10px] text-stone-400">@{profile?.username}</p>
              <button
                type="button"
                onClick={() => setFollowViewer(null)}
                className="absolute right-3 top-3 w-7 h-7 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-400 text-sm font-bold"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#F7F4F0]">
              {loadingCards ? (
                <div className="py-8 text-center text-xs text-stone-400">Loading sisters…</div>
              ) : followCards.length === 0 ? (
                <div className="py-8 text-center space-y-1.5">
                  <p className="text-sm">🌸</p>
                  <p className="text-xs font-bold text-[#2C2623]">No sisters yet</p>
                  <p className="text-[11px] text-stone-500">
                    {followViewer === 'followers'
                      ? 'No one follows this member yet.'
                      : 'This member does not follow anyone yet.'}
                  </p>
                </div>
              ) : (
                followCards.map((card) => (
                  <button
                    key={card.userId}
                    type="button"
                    onClick={() => {
                      setFollowViewer(null);
                      router.push(`/u/${card.username}`);
                    }}
                    className="w-full px-4 py-3 flex items-center space-x-3 text-left hover:bg-[#FAF7F5] transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-[#FFF0F7] border border-[#FCE7F3] overflow-hidden flex items-center justify-center text-sm font-bold text-[#5B103F] shrink-0">
                      {card.avatarUrl ? (
                        <img
                          src={card.avatarUrl}
                          alt={card.displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        card.displayName.charAt(0)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#2C2623] truncate">
                        {card.displayName}
                        {card.isMe && <span className="ml-1 text-stone-400 font-normal">· you</span>}
                      </p>
                      <p className="text-[11px] text-stone-400 truncate">@{card.username}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
