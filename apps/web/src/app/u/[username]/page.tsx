'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  MessageCircle,
  UserPlus,
  UserCheck,
  ShieldCheck,
  FileText,
  Heart,
} from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { apiRequest } from '@/lib/api';
import { toast } from '@/components/ui/Toast';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { formatDateShort, timeAgo } from '@/lib/time';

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

export default function PublicProfilePage() {
  const router = useRouter();
  const params = useParams();
  const username = String(params?.username || '').toLowerCase();
  const { isAuthenticated, openAuthModal } = useAuthStore();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [followStatus, setFollowStatus] = useState<FollowStatus | null>(null);
  const [profilePosts, setProfilePosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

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

  const handleToggleFollow = async () => {
    if (!isAuthenticated || !profile) {
      openAuthModal('register');
      return;
    }
    setToggling(true);
    try {
      const res = await apiRequest<any>(`/users/${profile.userId}/follow`, { method: 'POST' });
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

      <main className="flex-1 w-full max-w-2xl sm:max-w-lg mx-auto bg-white min-h-screen border-x border-[#EBE5DF] shadow-sm px-4 pb-24">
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
            {/* Identity header */}
            <div className="pt-6 pb-4 text-center space-y-1">
              <p className="text-[11px] text-stone-400 text-left">
                {profile.joinedAt ? `Joined ${formatDateShort(new Date(profile.joinedAt))}` : ''}
              </p>
              <div className="relative w-20 h-20 mx-auto">
                <div className="w-20 h-20 rounded-full overflow-hidden bg-[#FFF0F7] border-2 border-[#FCE7F3]">
                  {profile.avatarUrl ? (
                    <img src={profile.avatarUrl} alt={profile.displayName} className="w-full h-full object-cover" />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center text-2xl font-bold text-[#5B103F]">
                      {profile.displayName.charAt(0)}
                    </span>
                  )}
                </div>
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#5B103F] text-white flex items-center justify-center text-[10px] shadow"
                  title="Verified member"
                >
                  ✓
                </span>
              </div>
              <h1 className="font-serif text-xl font-bold text-[#2C2623]">{profile.displayName}</h1>
              <p className="text-xs text-stone-500">@{profile.username}</p>
              {profile.bio && (
                <p className="text-xs text-stone-600 max-w-sm mx-auto pt-1 leading-relaxed">{profile.bio}</p>
              )}
              {isFollowedBy && !isSelf && (
                <p className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-2 py-0.5 inline-block mt-1">
                  Follows you
                </p>
              )}
            </div>

            {/* Action row: Follow (X-style) + Message */}
            {!isSelf && (
              <div className="flex items-center justify-center space-x-2.5 pb-5">
                <button
                  type="button"
                  disabled={toggling}
                  onClick={handleToggleFollow}
                  onMouseEnter={(e) => {
                    if (isFollowing) e.currentTarget.classList.add('group-hovering');
                  }}
                  onMouseLeave={(e) => {
                    if (isFollowing) e.currentTarget.classList.remove('group-hovering');
                  }}
                  className={`flex items-center space-x-1.5 px-5 py-2 rounded-full text-xs font-bold transition-all disabled:opacity-50 ${
                    isFollowing
                      ? 'border border-[#EBE5DF] bg-white text-[#2C2623] hover:border-rose-300 hover:text-rose-600'
                      : 'bg-[#2C2623] hover:bg-[#5B103F] text-white shadow-sm'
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
              </div>
            )}
            {isSelf && (
              <div className="flex items-center justify-center pb-5">
                <span className="flex items-center space-x-1.5 text-[11px] text-stone-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  This is you — edit your details from your profile drawer
                </span>
              </div>
            )}

            {/* Stats */}
            <div className="bg-[#FFF0F7] border border-[#FCE7F3] rounded-2xl p-3.5 flex items-center justify-around divide-x divide-[#FCE7F3] mb-4">
              <div className="text-center px-2 flex-1">
                <p className="font-serif text-lg font-bold text-[#5B103F]">
                  {profile.stats?.posts ?? 0}
                </p>
                <p className="text-[11px] font-semibold text-stone-600 flex items-center justify-center space-x-1">
                  <FileText className="w-3 h-3" /> Posts
                </p>
              </div>
              <div className="text-center px-2 flex-1">
                <p className="font-serif text-lg font-bold text-[#5B103F]">
                  {profile.stats?.followers ?? 0}
                </p>
                <p className="text-[11px] font-semibold text-stone-600">Followers</p>
              </div>
              <div className="text-center px-2 flex-1">
                <p className="font-serif text-lg font-bold text-[#5B103F]">
                  {profile.stats?.following ?? 0}
                </p>
                <p className="text-[11px] font-semibold text-stone-600">Following</p>
              </div>
            </div>

            {/* Posts */}
            <h2 className="font-serif text-base font-bold text-[#2C2623] pb-2">Her reflections</h2>
            {profilePosts.length === 0 ? (
              <div className="py-10 px-4 text-center bg-[#FAF7F5] rounded-3xl border border-[#EBE5DF] space-y-2">
                <p className="text-sm">
                  {isSelf ? 'Share your first post 🌱' : 'No posts yet — her garden is still budding 🌱'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {profilePosts.map((p: any) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => router.push('/')}
                    className="w-full text-left bg-white rounded-2xl p-4 border border-[#EBE5DF] hover:border-[#FCE7F3] transition-colors space-y-1.5"
                  >
                    <p className="text-[10px] text-stone-400">{timeAgo(p.createdAt)}</p>
                    <p className="text-xs text-[#2C2623] leading-relaxed line-clamp-3 whitespace-pre-line">
                      {p.content}
                    </p>
                    <p className="text-[10px] text-stone-400 flex items-center space-x-1">
                      <Heart className="w-3 h-3 text-[#FE6CC5]" />
                      <span>{p.likesCount || 0} likes · {p.commentsCount || 0} comments</span>
                    </p>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
