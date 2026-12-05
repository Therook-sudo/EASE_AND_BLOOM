'use client';

import React, { useState, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Heart,
  MessageCircle,
  Share,
  Bookmark,
  Mail,
  MoreHorizontal,
  EyeOff,
  FilePlus,
  MinusCircle,
  VolumeX,
  UserX,
  Flag,
  Link as LinkIcon,
  Check,
  BarChart2,
  Play,
  Pause,
  BookOpen,
  Download,
  Volume2,
  Trash2,
  Pencil,
  Pin,
  Gift
} from 'lucide-react';
import { Post, CommunityNote } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import { toast } from '../ui/Toast';
import { isAudioMediaUrl } from '../../lib/audio';
import { timeAgo, pollTimeLeft } from '../../lib/time';
import { ReportContentModal, BlockSisterModal, MuteSisterModal } from '../modals/SafetyModals';
import CommunityNoteCard from '../notes/CommunityNoteCard';
import { ExpandableText } from './ExpandableText';
import EditPostModal from './EditPostModal';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { ModBadge } from '../ui/ModBadge';

const BOOK_EXTENSIONS = ['pdf', 'epub', 'mobi', 'azw3'];

/** Books are uploaded as attachments in mediaUrls; detect them by file extension. */
function isBookMediaUrl(url: string | null | undefined) {
  if (!url) return false;
  const path = url.split('?')[0].split('#')[0].toLowerCase();
  return BOOK_EXTENSIONS.some((ext) => path.endsWith(`.${ext}`));
}

function bookFileName(url: string) {
  const path = url.split('?')[0].split('#')[0];
  const raw = path.substring(path.lastIndexOf('/') + 1);
  try {
    const decoded = decodeURIComponent(raw);
    // Uploaded keys are prefixed with a UUID: strip it for a friendlier name.
    return decoded.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i, '');
  } catch {
    return raw;
  }
}

interface Props {
  post: Post;
  onPostUpdated?: (updated: Post) => void;
  onDeletePost?: (postId: string) => void;
  onOpenProposeNote?: (post: Post) => void;
  onOpenRateNote?: (note: CommunityNote) => void;
  onOpenThread?: (post: Post) => void;
  onOpenDirectMessage?: (recipientId: string) => void;
  onOpenReport?: (post: Post) => void;
  onOpenBlock?: (userId: string, displayName: string) => void;
}

export default function PostCard({
  post,
  onPostUpdated,
  onDeletePost,
  onOpenProposeNote,
  onOpenRateNote,
  onOpenThread,
  onOpenDirectMessage,
  onOpenReport,
  onOpenBlock,
}: Props) {
  const { user, isAuthenticated, openAuthModal } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();

  // Ownership: the API now sends `isMine` for every post (including anonymous
  // ones), with a username fallback for older sessions.
  const isTeam = ['MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN'].includes(user?.role || '');
  const isMyPost = Boolean(
    post.isMine ||
      (user &&
        post.author &&
        !post.isAnonymous &&
        (user.id === post.author.id ||
          (user.profile?.username &&
            post.author.username &&
            user.profile.username.toLowerCase() === post.author.username.toLowerCase()))),
  );

  /** Replies are for members: visitors are asked to sign up */
  const openThread = () => requireAuth(() => onOpenThread?.(post));
  const hiddenAuthor = Boolean(post.author?.isHidden);

  const openAuthorProfile = () => {
    if (hiddenAuthor) {
      openAuthModal('register');
      return;
    }
    if (post.isAnonymous || !post.author?.username) {
      openThread();
      return;
    }
    router.push(`/u/${post.author.username}`);
  };

  const handleDeletePost = async () => {
    if (!window.confirm('Are you sure you want to delete this post?')) return;
    try {
      await apiRequest(`/posts/${post.id}`, { method: 'DELETE' });
      toast('Post deleted', 'success');
      setShowOptionsMenu(false);
      onDeletePost?.(post.id);
    } catch (err: any) {
      toast(err.message || 'Could not delete post', 'error');
    }
  };

  const [isCwRevealed, setIsCwRevealed] = useState(!post.contentWarning);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [hasLiked, setHasLiked] = useState(post.hasLiked || false);
  const [showShareSheet, setShowShareSheet] = useState(false);
  // Safety windows this card opens itself when the page doesn't handle them
  const [safetySheet, setSafetySheet] = useState<'report' | 'block' | 'mute' | null>(null);
  // Hidden after she mutes or blocks the author
  const [hiddenByMe, setHiddenByMe] = useState(false);
  const [hasBookmarked, setHasBookmarked] = useState(post.hasBookmarked || false);
  const [poll, setPoll] = useState(post.poll);
  const [voting, setVoting] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  // Freeze the feed behind this card's menu and share sheet so it doesn't move
  useBodyScrollLock(showOptionsMenu || showShareSheet);

  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const requireAuth = (callback: () => void) => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    callback();
  };

  const handleLike = () => {
    requireAuth(async () => {
      const nextLiked = !hasLiked;
      const nextCount = nextLiked ? likesCount + 1 : Math.max(0, likesCount - 1);
      setHasLiked(nextLiked);
      setLikesCount(nextCount);

      try {
        const res = await apiRequest<any>(`/posts/${post.id}/reactions`, {
          method: 'POST',
          body: JSON.stringify({ reactionType: 'like' }),
        });
        if (res && res.likesCount !== undefined) {
          setLikesCount(res.likesCount);
          setHasLiked(res.hasLiked);
        }
      } catch (err) {
        // Keep optimistic like active
      }
    });
  };

  /** The post's own page, so a shared link opens this post */
  const postUrl = () => `${window.location.origin}/p/${post.id}`;
  /** A short preview for messages (never the text of a post behind a content warning) */
  const shareText = () => {
    if (post.contentWarning || !post.content) return 'A post on Ease & Bloom';
    const text = post.content.trim();
    return text.length > 120 ? `${text.slice(0, 117)}…` : text;
  };

  /** Copy link: only copies */
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(postUrl());
      toast('Link copied 🔗', 'success');
    } catch {
      toast('Could not copy the link.', 'error');
    }
  };

  /** Share: the phone's share sheet (WhatsApp, Messages…); our own menu where there isn't one */
  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Ease & Bloom', text: shareText(), url: postUrl() });
      } catch {
        // Closing the share sheet is not an error
      }
      return;
    }
    setShowShareSheet(true);
  };

  const shareTo = (where: 'whatsapp' | 'x' | 'email') => {
    const url = postUrl();
    const text = shareText();
    const links = {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
      x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      email: `mailto:?subject=${encodeURIComponent('A post on Ease & Bloom')}&body=${encodeURIComponent(`${text}\n\n${url}`)}`,
    };
    window.open(links[where], where === 'email' ? '_self' : '_blank', 'noopener');
    setShowShareSheet(false);
  };

  const handleBookmark = () => {
    requireAuth(async () => {
      const nextBookmarked = !hasBookmarked;
      setHasBookmarked(nextBookmarked);
      if (nextBookmarked) {
        toast('Saved to your bookmarks', 'success');
      } else {
        toast('Removed from bookmarks', 'info');
      }
      try {
        await apiRequest(`/posts/${post.id}/bookmark`, {
          method: 'POST',
        });
      } catch (err) {
        // Keep optimistic state active
      }
    });
  };

  // Closed if the server says so, or the end time has passed while the page was open
  const pollHasEnded = Boolean(
    poll && (poll.hasEnded || (poll.expiresAt && new Date(poll.expiresAt).getTime() <= Date.now())),
  );

  const handleVotePoll = async (optionId: string) => {
    requireAuth(async () => {
      if (!poll || voting || poll.userVotedOptionId || pollHasEnded) return;
      setVoting(true);

      const updatedTotal = (poll.totalVotes || 0) + 1;
      const updatedOptions = (poll.options || []).map((opt) => {
        const isSelected = opt.id === optionId;
        const newCount = isSelected ? (opt.votesCount || 0) + 1 : (opt.votesCount || 0);
        return {
          ...opt,
          votesCount: newCount,
          percentage: Math.round((newCount / updatedTotal) * 100),
        };
      });

      setPoll({
        ...poll,
        totalVotes: updatedTotal,
        userVotedOptionId: optionId,
        options: updatedOptions,
      });

      toast('Vote recorded', 'success');

      try {
        const res = await apiRequest<{ poll: any }>(`/posts/${post.id}/poll/vote`, {
          method: 'POST',
          body: JSON.stringify({ optionId }),
        });
        if (res && res.poll) {
          setPoll(res.poll);
        }
      } catch (err) {
        // Retain optimistic vote
      } finally {
        setVoting(false);
      }
    });
  };

  // Topic tags render as real chips in the body — the header shows only the
  // member and time, so topics can never be mistaken for a content warning.

  if (hiddenByMe) return null;

  return (
    <>
      <ReportContentModal
        isOpen={safetySheet === 'report'}
        onClose={() => setSafetySheet(null)}
        targetType="post"
        targetId={post.id}
        authorDisplayName={post.author.displayName}
      />
      <BlockSisterModal
        isOpen={safetySheet === 'block'}
        onClose={() => setSafetySheet(null)}
        targetUserId={post.author.id}
        targetDisplayName={post.author.displayName}
        onBlocked={() => setHiddenByMe(true)}
      />
      <MuteSisterModal
        isOpen={safetySheet === 'mute'}
        onClose={() => setSafetySheet(null)}
        targetUserId={post.author.id}
        username={post.author.username}
        onMuted={() => setHiddenByMe(true)}
      />
      <article
        className="bg-white rounded-3xl p-5 border border-[#EBE5DF] shadow-sm relative transition-shadow hover:shadow-md min-w-0"
        style={{ overflowWrap: "anywhere" }}
      >
        {/* Post Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-3">
            <div
              onClick={openAuthorProfile}
              className={`w-10 h-10 rounded-full overflow-hidden bg-[#FAF5F0] border border-[#EBE5DF] shrink-0 ${
                post.isAnonymous ? '' : 'cursor-pointer hover:opacity-85 transition-opacity'
              }`}
            >
              {hiddenAuthor ? (
                <div className="w-full h-full bg-gradient-to-br from-[#FCE4EF] to-[#EBE5DF] blur-[2px]" aria-hidden="true" />
              ) : post.isAnonymous ? (
                <div className="w-full h-full flex items-center justify-center bg-purple-100 text-purple-700 text-base font-bold">
                  🎭
                </div>
              ) : post.author.avatarUrl ? (
                <img
                  src={post.author.avatarUrl}
                  alt={post.author.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#FFF0F7] text-[#5B103F] text-sm font-bold">
                  {post.author.displayName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div className="leading-tight">
              <div className="flex items-center space-x-1">
                <span
                  onClick={openAuthorProfile}
                  className="font-bold text-sm text-[#2C2623] hover:underline cursor-pointer"
                >
                  {hiddenAuthor ? (
                    <span className="blur-[5px] select-none" aria-label="Hidden until you sign up">
                      Ease Bloom Member
                    </span>
                  ) : post.isAnonymous ? (
                    'Anonymous'
                  ) : (
                    post.author.displayName
                  )}
                </span>
                {!post.isAnonymous && !hiddenAuthor && <ModBadge role={post.author.role} />}
                {!post.isAnonymous && (post.author as any).isVerified && (
                  <span className="text-[#FE6CC5] text-xs" title="Verified Member">
                    ●
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500">
                {post.isPinned && (
                  <span className="mr-1 inline-flex items-center gap-0.5 font-semibold text-[#B5176F]">
                    {post.pinKind === 'challenge' ? (
                      <Gift className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <Pin className="w-3 h-3" aria-hidden="true" />
                    )}
                    {post.pinKind === 'challenge'
                      ? "Today's challenge question ·"
                      : post.pinKind === 'welcome'
                      ? 'Pinned welcome ·'
                      : 'Pinned ·'}
                  </span>
                )}
                {hiddenAuthor ? (
                  <span className="blur-[4px] select-none mr-1" aria-hidden="true">@membername</span>
                ) : (
                  !post.isAnonymous && `@${post.author.username} · `
                )}
                {timeAgo(post.createdAt)}
                {post.editedAt && (
                  <span className="text-stone-400"> · edited</span>
                )}
              </p>
              {/* On the main feed, say which community a post came from */}
              {post.community && !pathname?.startsWith('/communities/') && (
                <Link
                  href={`/communities/${post.community.slug}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-semibold text-[#5B103F] hover:underline"
                >
                  <span aria-hidden="true">{post.community.iconEmoji}</span>
                  <span>in {post.community.name}</span>
                </Link>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowOptionsMenu(true)}
            className="p-1.5 -mr-1 text-stone-400 hover:text-stone-700 hover:bg-stone-50 rounded-full transition-colors"
            aria-label="Post options"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>

        {/* Content Warning Blur Gate */}
        {post.contentWarning && !isCwRevealed ? (
          <div className="mt-4 p-6 bg-[#FAF7F5] rounded-2xl border border-[#EBE5DF] flex flex-col items-center text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#5B103F]">
              <EyeOff className="w-5 h-5 text-[#5B103F]" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#2C2623]">Content warning</h3>
              <p className="text-xs text-stone-600 mt-1 max-w-xs">
                This post talks about sensitive topics. Only open it if you feel up to it.
              </p>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF0F7] text-[#5B103F] border border-[#FCE7F3]">
                {post.contentWarning.replace('_', ' ')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsCwRevealed(true)}
              className="px-5 py-2 bg-[#FE6CC5] hover:bg-[#E02885] text-white font-bold text-xs rounded-full shadow-sm transition-all"
            >
              Show post
            </button>
            <button
              type="button"
              onClick={() => {}}
              className="text-xs text-stone-400 hover:text-stone-600 transition-colors"
            >
              Not right now
            </button>
          </div>
        ) : (
          /* Normal Post Content */
          <>
            {/* Post text: long posts show 8 lines with "Show more" */}
            <ExpandableText
              text={post.content}
              onClick={openThread}
              className="mt-3 text-xs sm:text-sm text-[#2C2623] leading-relaxed whitespace-pre-line cursor-pointer"
            />

            {/* Media Attachment */}
            {post.mediaUrls && post.mediaUrls.length > 0 && (
              isAudioMediaUrl(post.mediaUrls[0]) ? (
                <div className="mt-3 p-3.5 rounded-2xl bg-[#FFF0F7] border border-[#FDE1EF] flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (!audioRef.current) {
                          audioRef.current = new Audio(post.mediaUrls[0]);
                          audioRef.current.onended = () => setIsPlayingAudio(false);
                          audioRef.current.onerror = () => {
                            setIsPlayingAudio(false);
                            toast("This recording couldn't be played on your device.", 'error');
                          };
                        }
                        if (isPlayingAudio) {
                          audioRef.current.pause();
                          setIsPlayingAudio(false);
                        } else {
                          audioRef.current.play().catch(() => {
                            setIsPlayingAudio(false);
                            toast("This recording couldn't be played on your device.", 'error');
                          });
                          setIsPlayingAudio(true);
                        }
                      }}
                      className="w-10 h-10 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white flex items-center justify-center shadow-md transition-colors"
                    >
                      {isPlayingAudio ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 ml-0.5 fill-current" />}
                    </button>
                    <div>
                      <p className="text-xs font-bold text-[#5B103F]">Voice reflection</p>
                      <p className="text-[11px] text-stone-500">Tap to listen</p>
                    </div>
                  </div>
                  <Volume2 className="w-4 h-4 text-[#FE6CC5]" />
                </div>
              ) : isBookMediaUrl(post.mediaUrls[0]) ? (
                <a
                  href={post.mediaUrls[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="mt-3 p-3.5 rounded-2xl bg-[#5B103F] text-white flex items-center justify-between shadow-sm hover:bg-[#4a0c33] transition-colors"
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{bookFileName(post.mediaUrls[0])}</p>
                      <p className="text-[11px] text-white/70">Book club pick · tap to read or download</p>
                    </div>
                  </div>
                  <Download className="w-4 h-4 text-white/80 shrink-0" />
                </a>
              ) : (
                <div
                  onClick={openThread}
                  className="mt-3 rounded-2xl overflow-hidden border border-[#EBE5DF] bg-[#FAF5F0] cursor-pointer flex justify-center"
                >
                  <img
                    src={post.mediaUrls[0]}
                    alt="Post attachment"
                    loading="lazy"
                    className="block h-auto w-auto max-h-[70vh] max-w-full object-contain"
                  />
                </div>
              )
            )}

            {/* Poll Component */}
            {poll && (
              <div className="mt-3.5 p-4 rounded-2xl bg-[#FFF9F6] border border-[#F5E6DC] space-y-2.5">
                <div className="flex items-center justify-between text-xs text-[#2C2623] font-semibold">
                  <span>{poll.question}</span>
                  <BarChart2 className="w-4 h-4 text-stone-400" />
                </div>

                <div className="space-y-2">
                  {poll.options.map((opt) => {
                    const isUserVote = poll.userVotedOptionId === opt.id;
                    const showResults = Boolean(poll.userVotedOptionId || pollHasEnded);

                    return (
                      <button
                        key={opt.id}
                        disabled={showResults}
                        onClick={() => handleVotePoll(opt.id)}
                        className={`relative w-full text-left p-2.5 rounded-xl text-xs overflow-hidden border transition-all ${
                          showResults
                            ? 'border-[#EBE5DF] bg-white'
                            : 'border-[#EBE5DF] bg-white hover:border-[#FE6CC5]'
                        }`}
                      >
                        {showResults && (
                          <div
                            className={`absolute inset-y-0 left-0 transition-all duration-500 rounded-xl ${
                              isUserVote ? 'bg-[#FCE7F3]' : 'bg-[#FAF5F0]'
                            }`}
                            style={{ width: `${opt.percentage}%` }}
                          />
                        )}

                        <div className="relative flex items-center justify-between z-10 px-1">
                          <span
                            className={`flex items-center gap-1.5 font-medium ${
                              isUserVote ? 'text-[#5B103F] font-bold' : 'text-[#2C2623]'
                            }`}
                          >
                            {opt.optionText}
                            {isUserVote && (
                              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#FE6CC5] text-white">
                                Your vote
                              </span>
                            )}
                          </span>
                          {showResults && (
                            <span className="text-xs font-semibold text-stone-700">
                              {opt.percentage}%
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <p className="text-[11px] text-stone-500 pt-1">
                  👥 {poll.totalVotes ? `${poll.totalVotes} of us voted` : 'No votes yet'}
                  {poll.expiresAt ? ` · ${pollTimeLeft(poll.expiresAt)}` : ''}
                </p>
              </div>
            )}

            {/* Topic Tags */}
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {post.tags.map((t) => (
                  <span
                    key={t.id}
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FAF5F0] text-stone-600 border border-[#EFE8E1]"
                  >
                    #{t.name}
                  </span>
                ))}
              </div>
            )}

            {/* Context Note if present */}
            {post.communityNotes && post.communityNotes.length > 0 && (
              <CommunityNoteCard
                note={post.communityNotes[0]}
                onOpenRating={onOpenRateNote}
              />
            )}
          </>
        )}

        {/* 4-Item Action Bar */}
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#F0ECE7] text-stone-500 text-xs">
          {/* Like */}
          <button
            type="button"
            onClick={handleLike}
            className={`flex items-center space-x-1.5 transition-colors ${
              hasLiked ? 'text-[#FE6CC5] font-semibold' : 'hover:text-[#FE6CC5]'
            }`}
          >
            <Heart className={`w-4 h-4 ${hasLiked ? 'fill-[#FE6CC5] text-[#FE6CC5]' : ''}`} />
            <span>{likesCount}</span>
          </button>

          {/* Comment */}
          <button
            type="button"
            onClick={openThread}
            className="flex items-center space-x-1.5 hover:text-[#5B103F] transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{post.commentsCount || 0}</span>
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={handleShare}
            className="flex items-center space-x-1.5 hover:text-[#5B103F] transition-colors"
            aria-label="Share"
            title="Share"
          >
            <Share className="w-4 h-4" />
            <span>Share</span>
          </button>

          {/* Bookmark */}
          <button
            type="button"
            onClick={handleBookmark}
            className={`transition-colors ${
              hasBookmarked ? 'text-[#2C2623]' : 'hover:text-[#2C2623]'
            }`}
            aria-label="Bookmark"
          >
            <Bookmark className={`w-4 h-4 ${hasBookmarked ? 'fill-[#2C2623]' : ''}`} />
          </button>
        </div>
      </article>

      {/* Options Menu Sheet (Bottom Drawer Modal) */}
      {showOptionsMenu && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-[#EBE5DF] space-y-2 animate-in slide-in-from-bottom duration-200">
            {/* Header Handle */}
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-3 sm:hidden" />

            {isMyPost ? (
              <>
                {/* Author Option: Edit Post */}
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionsMenu(false);
                    setShowEditModal(true);
                  }}
                  className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] shrink-0">
                    <Pencil className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#2C2623]">Edit post</p>
                    <p className="text-[11px] text-stone-500">Fix a typo or add something you remembered</p>
                  </div>
                </button>

                {/* Author Option: Delete Post */}
                <button
                  type="button"
                  onClick={handleDeletePost}
                  className="w-full flex items-center space-x-3 p-3 hover:bg-rose-50 rounded-2xl text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-rose-600">Delete post</p>
                    <p className="text-[11px] text-stone-500">Remove this post from your profile and community feed</p>
                  </div>
                </button>

                {/* Author Option: Copy Link */}
                <button
                  type="button"
                  onClick={() => {
                    copyLink();
                    setShowOptionsMenu(false);
                  }}
                  className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 shrink-0">
                    <LinkIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#2C2623]">Copy link</p>
                  </div>
                </button>
              </>
            ) : (
              <>
                {/* The team (founder, crisis leads, moderators) can delete any post */}
                {isTeam && (
                  <button
                    type="button"
                    onClick={handleDeletePost}
                    className="w-full flex items-center space-x-3 p-3 hover:bg-rose-50 rounded-2xl text-left transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-rose-600">Delete post (team)</p>
                      <p className="text-[11px] text-stone-500">Remove this post from the app for everyone</p>
                    </div>
                  </button>
                )}

                {/* Add a note */}
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionsMenu(false);
                    requireAuth(() => onOpenProposeNote?.(post));
                  }}
                  className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] shrink-0">
                    <FilePlus className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#2C2623]">Add a note</p>
                    <p className="text-[11px] text-stone-500">Add helpful context to this post</p>
                  </div>
                </button>

                {/* Not interested */}
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionsMenu(false);
                    toast('We will show fewer posts like this in your feed.', 'info');
                  }}
                  className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 shrink-0">
                    <MinusCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#2C2623]">Not interested in this post</p>
                    <p className="text-[11px] text-stone-500">See fewer posts like this</p>
                  </div>
                </button>

                {/* Mute */}
                {!post.isAnonymous && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionsMenu(false);
                      requireAuth(() => setSafetySheet('mute'));
                    }}
                    className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 shrink-0">
                      <VolumeX className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#2C2623]">Mute @{post.author.username}</p>
                      <p className="text-[11px] text-stone-500">Hide her posts without her knowing</p>
                    </div>
                  </button>
                )}

                {/* Block */}
                {!post.isAnonymous && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionsMenu(false);
                      if (onOpenBlock && post.author.id) {
                        onOpenBlock(post.author.id, post.author.displayName);
                      } else {
                        requireAuth(() => setSafetySheet('block'));
                      }
                    }}
                    className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 shrink-0">
                      <UserX className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#2C2623]">Block @{post.author.username}</p>
                      <p className="text-[11px] text-stone-500">She won&apos;t be able to see or message you</p>
                    </div>
                  </button>
                )}

                {/* Report post */}
                <button
                  type="button"
                  onClick={() => {
                    setShowOptionsMenu(false);
                    if (onOpenReport) {
                      onOpenReport(post);
                    } else {
                      requireAuth(() => setSafetySheet('report'));
                    }
                  }}
                  className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-rose-50 flex items-center justify-center text-[#D12B58] shrink-0">
                    <Flag className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#D12B58]">Report post</p>
                    <p className="text-[11px] text-stone-500">Let our team know something is wrong</p>
                  </div>
                </button>

                {/* Copy link */}
                <button
                  type="button"
                  onClick={() => {
                    copyLink();
                    setShowOptionsMenu(false);
                  }}
                  className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 shrink-0">
                    <LinkIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#2C2623]">Copy link</p>
                  </div>
                </button>
              </>
            )}

            {/* Cancel */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowOptionsMenu(false)}
                className="w-full py-3 bg-[#FAF5F0] hover:bg-[#EFE8E1] text-stone-700 text-xs font-bold rounded-full transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share menu (computers without a built-in share sheet) */}
      {showShareSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm"
          onClick={() => setShowShareSheet(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-[#EBE5DF] space-y-1 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-3 sm:hidden" />
            <p className="text-sm font-bold text-[#2C2623] text-center pb-2">Share post</p>
            {([
              { id: 'whatsapp', label: 'WhatsApp', icon: <MessageCircle className="w-4 h-4" />, tint: 'bg-emerald-50 text-emerald-600' },
              { id: 'x', label: 'X (Twitter)', icon: <span className="text-sm font-bold">𝕏</span>, tint: 'bg-stone-100 text-[#2C2623]' },
              { id: 'email', label: 'Email', icon: <Mail className="w-4 h-4" />, tint: 'bg-[#FFF0F7] text-[#E0399B]' },
            ] as const).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => shareTo(o.id)}
                className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
              >
                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${o.tint}`}>{o.icon}</div>
                <p className="text-xs font-bold text-[#2C2623]">{o.label}</p>
              </button>
            ))}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowShareSheet(false)}
                className="w-full py-3 bg-[#FAF5F0] hover:bg-[#EFE8E1] text-stone-700 text-xs font-bold rounded-full transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      <EditPostModal
        post={post}
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onUpdated={(updated) => onPostUpdated?.(updated)}
      />
    </>
  );
}
