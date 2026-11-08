'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Users as UsersIcon,
  ScrollText,
  Pencil,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../../lib/auth-store';
import { CommunitySummary, Post } from '../../../lib/types';
import { apiRequest } from '../../../lib/api';
import { toast } from '../../../components/ui/Toast';
import { BrandLogo } from '../../../components/brand/BrandLogo';
import { AppSidebar } from '../../../components/layout/AppSidebar';
import { AppRightRail } from '../../../components/layout/AppRightRail';
import AuthModal from '../../../components/auth/AuthModal';
import PostCard from '../../../components/feed/PostCard';
import CreatePostModal from '../../../components/feed/CreatePostModal';
import { DiscussionThreadModal } from '../../../components/feed/DiscussionThreadModal';
import { ReportContentModal, BlockSisterModal } from '../../../components/modals/SafetyModals';

interface CommunityDetail extends CommunitySummary {
  guidelines?: string;
}

interface MemberCard {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  role: string;
  isMe: boolean;
}

/**
 * Community detail — guidelines, members and its very own feed.
 */
export default function CommunityDetailPage() {
  const router = useRouter();
  const params = useParams();
  const slugOrId = String(params?.id || '');
  const { isAuthenticated, openAuthModal } = useAuthStore();

  const [community, setCommunity] = useState<CommunityDetail | null>(null);
  const [members, setMembers] = useState<MemberCard[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinBusy, setJoinBusy] = useState(false);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [showGuidelines, setShowGuidelines] = useState(false);
  const [activeThreadPost, setActiveThreadPost] = useState<Post | null>(null);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [blockSister, setBlockSister] = useState<{ id: string; name: string } | null>(null);

  const loadCommunity = useCallback(async () => {
    if (!slugOrId) return;
    setLoading(true);
    try {
      const res = await apiRequest<CommunityDetail>(`/communities/${encodeURIComponent(slugOrId)}`);
      setCommunity(res);
      // Feed + members
      try {
        const feed = await apiRequest<{ items: Post[] }>(`/posts?communityId=${encodeURIComponent(res.id)}`);
        setPosts(Array.isArray(feed?.items) ? feed.items : []);
      } catch {
        setPosts([]);
      }
      try {
        const memberList = await apiRequest<MemberCard[]>(`/communities/${encodeURIComponent(res.slug)}/members`);
        setMembers(Array.isArray(memberList) ? memberList : []);
      } catch {
        setMembers([]);
      }
    } catch (err: any) {
      toast(err.message || 'Community not found.', 'error');
      setCommunity(null);
    } finally {
      setLoading(false);
    }
  }, [slugOrId]);

  useEffect(() => {
    if (isAuthenticated !== undefined) {
      loadCommunity();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugOrId, isAuthenticated]);

  const handleJoinToggle = async () => {
    if (!isAuthenticated || !community) {
      openAuthModal('register');
      return;
    }
    setJoinBusy(true);
    try {
      if (community.isJoined) {
        await apiRequest(`/communities/${community.slug}/leave`, { method: 'POST' });
        toast(`You left ${community.name}.`, 'success');
      } else {
        await apiRequest(`/communities/${community.slug}/join`, { method: 'POST' });
        toast(`Welcome to ${community.name} ${community.iconEmoji || '🌸'}`, 'success');
      }
      await loadCommunity();
    } catch (err: any) {
      toast(err.message || 'Could not update membership.', 'error');
    } finally {
      setJoinBusy(false);
    }
  };

  const isMember = Boolean(community?.isJoined);
  const accent = community?.bannerColor || '#FE6CC5';

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex">
      <AuthModal />
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-24">
        {/* Top header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3 min-w-0">
            <Link
              href="/communities"
              className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full hover:bg-stone-100 transition-colors"
              aria-label="Back to communities"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#2C2623] truncate">
                {community?.name || 'Community'}
              </p>
              <p className="text-[10px] text-stone-400">
                {community ? `${community.memberCount} members · ${community.postsCount} posts` : 'Loading…'}
              </p>
            </div>
          </div>
          <div className="lg:hidden">
            <BrandLogo variant="header" />
          </div>
        </header>

        {loading ? (
          <div className="py-16 text-center text-xs text-stone-400">Opening the community door…</div>
        ) : !community ? (
          <div className="py-16 px-6 text-center space-y-2">
            <p className="text-base">🌸</p>
            <h2 className="text-sm font-bold text-[#2C2623]">Community not found</h2>
            <Link
              href="/communities"
              className="inline-block px-5 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white font-semibold text-xs transition-colors shadow-sm"
            >
              Browse communities
            </Link>
          </div>
        ) : (
          <>
            {/* Banner */}
            <div
              className="h-24 sm:h-28 w-full flex items-center justify-center"
              style={{ background: `linear-gradient(135deg, ${accent}CC, ${accent}33, #FFF0F7)` }}
            >
              <span className="text-4xl">{community.iconEmoji || '🌸'}</span>
            </div>

            <div className="px-4">
              {/* Identity + actions */}
              <div className="flex items-start justify-between pt-3">
                <div className="min-w-0">
                  <h1 className="font-serif text-xl font-bold text-[#2C2623]">{community.name}</h1>
                  <p className="text-xs text-stone-500 pt-0.5">
                    Created by <span className="font-semibold">@{community.creator?.username || 'sister'}</span>
                    {community.isOwner && (
                      <span className="ml-1.5 text-[10px] bg-[#FFF0F7] text-[#5B103F] border border-[#FCE7F3] px-1.5 py-0.5 rounded-full font-bold">
                        You own this
                      </span>
                    )}
                  </p>
                </div>
                {community.isOwner ? (
                  <button
                    type="button"
                    disabled
                    className="px-4 py-1.5 rounded-full border border-[#FCE7F3] bg-[#FFF0F7] text-[#5B103F] text-[11px] font-bold shrink-0"
                  >
                    🌿 Owner
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleJoinToggle}
                    disabled={joinBusy}
                    className={`px-4 py-1.5 rounded-full text-[11px] font-bold shadow-sm transition-colors disabled:opacity-50 shrink-0 ${
                      isMember
                        ? 'border border-[#EBE5DF] bg-white text-[#2C2623] hover:border-rose-300 hover:text-rose-600'
                        : 'bg-[#2C2623] hover:bg-[#5B103F] text-white'
                    }`}
                  >
                    {isMember ? 'Joined' : 'Join'}
                  </button>
                )}
              </div>

              {community.description && (
                <p className="text-xs text-stone-700 pt-2 leading-relaxed">{community.description}</p>
              )}

              {/* Meta row: members, guidelines, posts */}
              <div className="flex items-center space-x-4 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowMembers(true)}
                  className="text-stone-600 hover:underline flex items-center space-x-1"
                >
                  <UsersIcon className="w-3.5 h-3.5 text-stone-400" />
                  <strong className="font-bold text-[#2C2623]">{community.memberCount}</strong>
                  <span>Members</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuidelines(true)}
                  className="text-stone-600 hover:underline flex items-center space-x-1"
                >
                  <ScrollText className="w-3.5 h-3.5 text-stone-400" />
                  <span>Guidelines</span>
                </button>
              </div>

              {!isMember && (
                <div className="mt-3 bg-[#FFF0F7] border border-[#FCE7F3] rounded-2xl p-3 flex items-center justify-between gap-3">
                  <p className="text-[11px] text-stone-600 leading-relaxed">
                    Join to post here and read the full house guidelines.
                  </p>
                  <button
                    type="button"
                    onClick={handleJoinToggle}
                    disabled={joinBusy}
                    className="px-3.5 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-[11px] font-bold shrink-0 disabled:opacity-50"
                  >
                    Join to post
                  </button>
                </div>
              )}
            </div>

            {/* Community feed */}
            <div className="px-4 py-3 space-y-4">
              <div className="flex items-center justify-between px-1 pb-1">
                <h2 className="font-sans font-bold text-base text-[#1A1A1A] tracking-tight">
                  Community posts
                </h2>
                {isMember && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAuthenticated) {
                        openAuthModal('register');
                        return;
                      }
                      setIsComposeOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-[11px] font-bold shadow-sm transition-colors flex items-center space-x-1"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>New post</span>
                  </button>
                )}
              </div>

              {posts.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2 bg-[#FAF7F5] rounded-3xl border border-[#EBE5DF] my-2">
                  <p className="text-base">{isMember ? '🌱' : '🔒'}</p>
                  <h3 className="font-serif text-sm font-bold text-[#2C2623]">
                    {isMember ? 'No posts in this community yet' : 'Members-only corner'}
                  </h3>
                  <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                    {isMember
                      ? 'Start the first conversation — compose from the home feed with this community selected.'
                      : 'Posts shared here stay inside the community.'}
                  </p>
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
          </>
        )}
      </div>

      <AppRightRail />

      {/* Compose into this community */}
      <CreatePostModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onPostCreated={(newPost) => {
          setIsComposeOpen(false);
          if (newPost?.id) {
            setPosts((prev) => [newPost, ...prev.filter((p) => p?.id !== newPost.id)]);
          } else {
            loadCommunity();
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

      {/* Members modal */}
      {showMembers && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          onClick={() => setShowMembers(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col max-h-[70vh] overflow-hidden animate-in fade-in duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-[#F0ECE7] text-center relative">
              <p className="text-sm font-bold text-[#2C2623]">Members</p>
              <p className="text-[10px] text-stone-400">{community?.name}</p>
              <button
                type="button"
                onClick={() => setShowMembers(false)}
                className="absolute right-3 top-3 w-7 h-7 rounded-full hover:bg-stone-100 flex items-center justify-center text-stone-400 text-sm font-bold"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#F7F4F0]">
              {members.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-400">No members yet 🌱</div>
              ) : (
                members.map((m) => (
                  <button
                    key={m.userId}
                    type="button"
                    onClick={() => {
                      setShowMembers(false);
                      router.push(`/u/${m.username}`);
                    }}
                    className="w-full px-4 py-3 flex items-center space-x-3 text-left hover:bg-[#FAF7F5] transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-[#FFF0F7] border border-[#FCE7F3] overflow-hidden flex items-center justify-center text-sm font-bold text-[#5B103F] shrink-0">
                      {m.avatarUrl ? (
                        <img src={m.avatarUrl} alt={m.displayName} className="w-full h-full object-cover" />
                      ) : (
                        m.displayName.charAt(0)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#2C2623] truncate">
                        {m.displayName}
                        {m.isMe && <span className="ml-1 text-stone-400 font-normal">· you</span>}
                      </p>
                      <p className="text-[11px] text-stone-400 truncate">
                        @{m.username}
                        {m.role === 'owner' && (
                          <span className="ml-1.5 text-[10px] text-[#5B103F] font-bold">· owner 🌿</span>
                        )}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Guidelines modal */}
      {showGuidelines && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col max-h-[70vh] overflow-hidden animate-in fade-in duration-150">
            <div className="px-4 py-3.5 border-b border-[#F0ECE7] flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[#2C2623] flex items-center space-x-1.5">
                  <ScrollText className="w-4 h-4 text-[#FE6CC5]" />
                  <span>House guidelines</span>
                </p>
                <p className="text-[10px] text-stone-400">{community?.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuidelines(false)}
                className="text-stone-400 hover:text-stone-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {community?.guidelines?.trim() ? (
                <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-line">
                  {community.guidelines}
                </p>
              ) : (
                <div className="text-center space-y-2 py-6">
                  <p className="text-sm">🕊️</p>
                  <p className="text-xs font-bold text-[#2C2623]">No custom guidelines yet</p>
                  <p className="text-[11px] text-stone-500">
                    This community follows the platform-wide kindness rules. The owner can add house rules anytime.
                  </p>
                </div>
              )}
              {!isMember && (
                <button
                  type="button"
                  onClick={() => {
                    setShowGuidelines(false);
                    handleJoinToggle();
                  }}
                  className="w-full mt-4 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold transition-colors disabled:opacity-50"
                >
                  Agree & join
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
