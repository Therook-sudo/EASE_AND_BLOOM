'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Post, Comment } from '@/lib/types';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { toast } from '../ui/Toast';
import { EmojiPicker } from '../ui/EmojiPicker';
import {
  ArrowLeft,
  Heart,
  Bookmark,
  MoreHorizontal,
  Send,
  Smile,
  CornerDownRight,
  EyeOff,
  X,
  AtSign,
  Pencil,
  Image as ImageIcon,
} from 'lucide-react';
import { uploadMediaAsset } from '../../lib/upload';
import CommunityNoteCard from '../notes/CommunityNoteCard';
import { RichText } from './RichText';
import { timeAgo } from '../../lib/time';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { BunnyLoader } from '../ui/BunnyLoader';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { ModBadge } from '../ui/ModBadge';
import { challengeDayFor } from '../../lib/challengeTask';

interface DiscussionThreadModalProps {
  post: Post | null;
  isOpen: boolean;
  onClose: () => void;
  onPostUpdated?: (updatedPost: Post) => void;
  onOpenNotesQueue?: () => void;
}

interface MentionSister {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
}

/** Walk the one-level reply tree and update a single comment. */
function updateCommentInTree(
  comments: any[],
  id: string,
  updater: (comment: any) => any,
): any[] {
  return comments.map((c) => {
    if (c.id === id) return updater(c);
    if (Array.isArray(c.replies) && c.replies.some((r: any) => r.id === id)) {
      return { ...c, replies: c.replies.map((r: any) => (r.id === id ? updater(r) : r)) };
    }
    return c;
  });
}

export function DiscussionThreadModal({
  post,
  isOpen,
  onClose,
  onPostUpdated,
  onOpenNotesQueue,
}: DiscussionThreadModalProps) {
  const { isAuthenticated, openAuthModal } = useAuthStore();
  const [comments, setComments] = useState<any[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<{ id: string; authorName: string } | null>(null);
  const [isCwRevealed, setIsCwRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Post like lives locally so tapping feels instant
  const [postLikes, setPostLikes] = useState(post?.likesCount || 0);
  const [postHasLiked, setPostHasLiked] = useState(Boolean(post?.hasLiked));

  // Editing a reply in place
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // @mention picker for the reply box
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStart, setMentionStart] = useState<number | null>(null);
  const [mentionResults, setMentionResults] = useState<MentionSister[]>([]);
  const [mentionLoading, setMentionLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // A photo to send with the reply
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [replyPhoto, setReplyPhoto] = useState<File | null>(null);
  const [replyPhotoPreview, setReplyPhotoPreview] = useState<string | null>(null);
  const clearReplyPhoto = () => {
    if (replyPhotoPreview) URL.revokeObjectURL(replyPhotoPreview);
    setReplyPhoto(null);
    setReplyPhotoPreview(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
  };
  const pickReplyPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose a photo.', 'error');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast('That photo is too large. Please choose one under 15 MB.', 'error');
      return;
    }
    if (replyPhotoPreview) URL.revokeObjectURL(replyPhotoPreview);
    setReplyPhoto(file);
    setReplyPhotoPreview(URL.createObjectURL(file));
  };

  // Keep the feed behind the sheet perfectly still on phones
  useBodyScrollLock(isOpen);

  const fetchComments = async (silent = false) => {
    if (!post) return;
    // Background refreshes stay invisible; the first load shows the bunny
    if (!silent) setLoadingComments(true);
    try {
      const data = (await apiRequest<any>(`/posts/${post.id}/comments`)) as Comment[];
      setComments(Array.isArray(data) ? data : []);
    } catch {
      if (!silent) setComments([]);
    } finally {
      if (!silent) setLoadingComments(false);
    }
  };

  useEffect(() => {
    if (isOpen && post) {
      setIsCwRevealed(!post.contentWarning);
      setPostLikes(post.likesCount || 0);
      setPostHasLiked(Boolean(post.hasLiked));
      void fetchComments();
    } else {
      setComments([]);
      setCommentText('');
      setReplyingTo(null);
      setShowEmojiPicker(false);
      setEditingCommentId(null);
      setMentionQuery(null);
      setMentionStart(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, post?.id]);

  // iPhone home-screen apps resume instead of reloading: keep replies fresh
  useRefreshOnReturn(() => fetchComments(true), {
    enabled: isOpen && Boolean(post),
    intervalMs: 15_000,
  });

  // @mention suggestions while typing @username
  useEffect(() => {
    if (mentionQuery === null) {
      setMentionResults([]);
      return;
    }
    let cancelled = false;
    setMentionLoading(true);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ limit: '5' });
      if (mentionQuery) params.set('q', mentionQuery);
      apiRequest<MentionSister[]>(`/users/connections/suggestions?${params.toString()}`)
        .then((data) => {
          if (!cancelled) setMentionResults(Array.isArray(data) ? data.slice(0, 5) : []);
        })
        .catch(() => {
          if (!cancelled) setMentionResults([]);
        })
        .finally(() => {
          if (!cancelled) setMentionLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mentionQuery]);

  const syncMention = (value: string, caret: number | null) => {
    const pos = caret ?? value.length;
    const match = value.slice(0, pos).match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (match) {
      setMentionStart(pos - match[1].length - 1);
      setMentionQuery(match[1]);
    } else {
      setMentionStart(null);
      setMentionQuery(null);
    }
  };

  const insertMention = (sister: MentionSister) => {
    if (mentionStart === null) return;
    const caret = inputRef.current?.selectionStart ?? commentText.length;
    const next = `${commentText.slice(0, mentionStart)}@${sister.username} ${commentText.slice(caret)}`.slice(0, 1000);
    setCommentText(next);
    setMentionStart(null);
    setMentionQuery(null);
    setMentionResults([]);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const pos = Math.min(next.length, mentionStart + sister.username.length + 2);
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || (!commentText.trim() && !replyPhoto) || submitting) return;

    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }

    setSubmitting(true);
    const text = commentText.trim();

    try {
      const mediaUrl = replyPhoto ? await uploadMediaAsset(replyPhoto, 'posts') : undefined;
      await apiRequest<any>(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          content: text,
          mediaUrl,
          parentCommentId: replyingTo?.id || undefined,
          // Counts for today's challenge only when she started from the challenge page
          challengeDay: challengeDayFor('comment'),
        }),
      });

      setCommentText('');
      clearReplyPhoto();
      setReplyingTo(null);
      setMentionQuery(null);
      setMentionStart(null);
      await fetchComments();
      toast('Reply posted', 'success');
      if (onPostUpdated) {
        onPostUpdated({
          ...post,
          commentsCount: (post.commentsCount || 0) + 1,
        });
      }
    } catch (err: any) {
      toast(err.message || 'Failed to post reply.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLikePost = async () => {
    if (!post) return;
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    const nextLiked = !postHasLiked;
    const nextCount = nextLiked ? postLikes + 1 : Math.max(0, postLikes - 1);
    setPostHasLiked(nextLiked);
    setPostLikes(nextCount);
    try {
      const res = await apiRequest<any>(`/posts/${post.id}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ reactionType: 'like' }),
      });
      if (res && typeof res.likesCount === 'number') {
        setPostLikes(res.likesCount);
        setPostHasLiked(Boolean(res.hasLiked));
        onPostUpdated?.({
          ...post,
          likesCount: res.likesCount,
          hasLiked: Boolean(res.hasLiked),
        });
      }
    } catch {
      setPostHasLiked(!nextLiked);
      setPostLikes(postLikes);
    }
  };

  const handleLikeComment = async (comment: any) => {
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    const nextLiked = !comment.hasLiked;
    const optimisticCount = Math.max(0, (comment.likesCount || 0) + (nextLiked ? 1 : -1));
    setComments((prev) =>
      updateCommentInTree(prev, comment.id, (c) => ({
        ...c,
        hasLiked: nextLiked,
        likesCount: optimisticCount,
      })),
    );

    try {
      const res = await apiRequest<{ likesCount: number; hasLiked: boolean }>(
        `/posts/comments/${comment.id}/like`,
        { method: 'POST' },
      );
      setComments((prev) =>
        updateCommentInTree(prev, comment.id, (c) => ({
          ...c,
          hasLiked: res.hasLiked,
          likesCount: res.likesCount,
        })),
      );
    } catch (err: any) {
      // Put the heart back where it was if the server said no
      setComments((prev) =>
        updateCommentInTree(prev, comment.id, (c) => ({
          ...c,
          hasLiked: comment.hasLiked,
          likesCount: comment.likesCount,
        })),
      );
      toast(err?.message || 'Could not save that like.', 'error');
    }
  };

  const startEditing = (comment: any) => {
    setEditingCommentId(comment.id);
    setEditText(comment.content || '');
  };

  const saveEdit = async (commentId: string) => {
    const text = editText.trim();
    if (!text || savingEdit) return;
    setSavingEdit(true);
    try {
      const updated = await apiRequest<any>(`/posts/comments/${commentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content: text }),
      });
      setComments((prev) => updateCommentInTree(prev, commentId, (c) => ({ ...c, ...updated })));
      setEditingCommentId(null);
      setEditText('');
      toast(updated?.hiddenForReview ? 'Reply saved and sent for review.' : 'Reply updated', 'success');
      if (updated?.hiddenForReview) await fetchComments();
    } catch (err: any) {
      toast(err?.message || 'Could not save your reply.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  if (!isOpen || !post) return null;

  /** One reply row (top-level or nested). */
  const renderComment = (c: any, isReply = false) => (
    <div
      key={c.id}
      className={
        isReply
          ? 'space-y-1.5'
          : 'bg-white rounded-2xl p-4 border border-[#EBE5DF] space-y-2.5 shadow-sm'
      }
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-2.5">
          <div
            className={`${
              isReply ? 'w-6 h-6' : 'w-8 h-8'
            } rounded-full overflow-hidden bg-stone-100 border border-[#EBE5DF] shrink-0`}
          >
            {c.author.avatarUrl ? (
              <img src={c.author.avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-stone-700">
                {c.author.displayName.charAt(0)}
              </div>
            )}
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <p className={`${isReply ? 'text-[11px]' : 'text-xs'} font-bold text-[#2C2623]`}>
                {c.author.displayName}
              </p>
              {!c.isAnonymous && <ModBadge role={c.author.role} />}
              {!c.isAnonymous && (
                <p className="text-[10px] text-stone-400">@{c.author.username}</p>
              )}
            </div>
            <p className="text-[10px] text-stone-400">
              {timeAgo(c.createdAt)}
              {c.editedAt && <span className="text-stone-400"> · edited</span>}
            </p>
          </div>
        </div>
        {!isReply && (
          <button type="button" className="text-stone-300 hover:text-stone-600">
            <MoreHorizontal className="w-4 h-4" />
          </button>
        )}
      </div>

      {editingCommentId === c.id ? (
        <div className="space-y-2">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value.slice(0, 1000))}
            rows={3}
            className="w-full text-xs text-stone-800 p-2.5 rounded-xl border border-[#FE6CC5] bg-[#FFFAFD] focus:outline-none resize-none"
          />
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => saveEdit(c.id)}
              disabled={savingEdit || !editText.trim()}
              className="px-3 py-1 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white text-[11px] font-bold disabled:opacity-50"
            >
              {savingEdit ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCommentId(null);
                setEditText('');
              }}
              className="px-3 py-1 rounded-full bg-[#FAF5F0] text-stone-600 text-[11px] font-bold hover:bg-[#EFE8E1]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          {c.content && (
            <RichText
              text={c.content}
              className="text-xs text-stone-800 leading-relaxed whitespace-pre-line"
            />
          )}
          {c.mediaUrl && (
            <a href={c.mediaUrl} target="_blank" rel="noopener noreferrer" className="block mt-2">
              <img
                src={c.mediaUrl}
                alt="Photo shared in a reply"
                loading="lazy"
                className="block max-h-[70vh] w-auto max-w-full rounded-2xl border border-[#EBE5DF] object-contain"
              />
            </a>
          )}
        </>
      )}

      <div className="flex items-center space-x-4 text-xs text-stone-400 pt-1">
        <button
          type="button"
          onClick={() => handleLikeComment(c)}
          className={`flex items-center space-x-1 transition-colors ${
            c.hasLiked ? 'text-[#E02885] font-semibold' : 'hover:text-[#FE6CC5]'
          }`}
          aria-label={c.hasLiked ? 'Unlike this reply' : 'Like this reply'}
        >
          <Heart
            className={`w-3.5 h-3.5 ${c.hasLiked ? 'fill-[#FE6CC5] text-[#FE6CC5]' : ''}`}
          />
          <span>{c.likesCount || 0}</span>
        </button>
        <button
          type="button"
          onClick={() => setReplyingTo({ id: c.id, authorName: c.author.displayName })}
          className="hover:text-stone-700 font-medium"
        >
          Reply
        </button>
        {c.isMine && editingCommentId !== c.id && (
          <button
            type="button"
            onClick={() => startEditing(c)}
            className="flex items-center space-x-1 hover:text-[#5B103F] font-medium"
          >
            <Pencil className="w-3 h-3" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {!isReply && c.replies && c.replies.length > 0 && (
        <div className="pl-4 pt-2 border-l-2 border-[#FCE7F3] space-y-3 mt-2">
          {c.replies.map((reply: any) => renderComment(reply, true))}
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overflow-hidden overscroll-contain">
      <div className="w-full max-w-sm sm:max-w-md bg-[#FAF7F5] sm:rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col h-full sm:h-[90vh] max-h-[820px] overflow-hidden">
        {/* Top Header */}
        <div className="bg-white px-4 py-3 border-b border-[#EBE5DF] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center space-x-1.5 text-xs font-bold text-[#2C2623] hover:text-[#FE6CC5] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Post</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-700 rounded-full transition-colors"
            aria-label="Close thread"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Thread Content — only this area scrolls */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
          {/* Post Card */}
          <div className="bg-white rounded-3xl p-5 border border-[#EBE5DF] shadow-sm space-y-3">
            {/* Author info */}
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-[#FAF5F0] border border-[#EBE5DF] overflow-hidden shrink-0">
                {post.isAnonymous ? (
                  <div className="w-full h-full flex items-center justify-center bg-purple-100 text-purple-700 font-bold">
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
                    {post.author.displayName.charAt(0)}
                  </div>
                )}
              </div>
              <div>
                <p className="flex items-center gap-1 text-xs font-bold text-[#2C2623]">
                  {post.isAnonymous ? 'Anonymous' : post.author.displayName}
                  {!post.isAnonymous && <ModBadge role={post.author.role} />}
                </p>
                <p className="text-[11px] text-stone-500">
                  {!post.isAnonymous && `@${post.author.username} · `}
                  {timeAgo(post.createdAt)}
                  {post.editedAt && <span className="text-stone-400"> · edited</span>}
                </p>
              </div>
            </div>

            {/* Content Warning Blur Gate if active */}
            {post.contentWarning && !isCwRevealed ? (
              <div className="p-6 bg-[#FAF7F5] rounded-2xl border border-[#EBE5DF] flex flex-col items-center text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#5B103F]">
                  <EyeOff className="w-5 h-5 text-[#5B103F]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#2C2623]">Content warning</h3>
                  <p className="text-xs text-stone-600 mt-1 max-w-xs">
                    This post talks about sensitive topics. Only open it if you feel up to it.
                  </p>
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
                  onClick={onClose}
                  className="text-xs text-stone-400 hover:text-stone-600"
                >
                  Not right now
                </button>
              </div>
            ) : (
              <>
                <RichText
                  text={post.content}
                  className="text-xs sm:text-sm text-[#2C2623] leading-relaxed whitespace-pre-line"
                />

                {post.mediaUrls && post.mediaUrls.length > 0 && (
                  <div className="rounded-2xl overflow-hidden border border-[#EBE5DF] bg-[#FAF5F0] flex justify-center">
                    <img
                      src={post.mediaUrls[0]}
                      alt=""
                      loading="lazy"
                      className="block h-auto w-auto max-h-[70vh] max-w-full object-contain"
                    />
                  </div>
                )}

                {post.tags && post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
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

                {post.communityNotes && post.communityNotes.length > 0 && (
                  <CommunityNoteCard note={post.communityNotes[0]} />
                )}

                <div className="flex items-center justify-between pt-3 border-t border-[#F0ECE7] text-stone-500 text-xs">
                  <button
                    type="button"
                    onClick={handleLikePost}
                    className={`flex items-center space-x-1.5 transition-colors ${
                      postHasLiked ? 'text-[#FE6CC5] font-semibold' : 'hover:text-[#FE6CC5]'
                    }`}
                    aria-label={postHasLiked ? 'Unlike this post' : 'Like this post'}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        postHasLiked ? 'fill-[#FE6CC5] text-[#FE6CC5]' : ''
                      }`}
                    />
                    <span>{postLikes}</span>
                  </button>
                  <span className="flex items-center space-x-1.5">
                    <span className="font-semibold">{post.commentsCount || 0}</span>
                    <span>comments</span>
                  </span>
                  <Bookmark className="w-4 h-4" />
                </div>
              </>
            )}
          </div>

          {/* Comments Section */}
          <div className="space-y-3 pt-2">
            <h3 className="font-serif text-base font-bold text-[#2C2623] px-1">Comments</h3>

            <div className="space-y-3">
              {loadingComments && comments.length === 0 ? (
                <BunnyLoader compact label="Bunny is fetching the replies…" />
              ) : comments.length === 0 ? (
                <div className="py-8 text-center space-y-2 bg-white rounded-2xl border border-[#EBE5DF]">
                  <p className="text-xs font-bold text-[#2C2623]">No replies yet</p>
                  <p className="text-[11px] text-stone-500 max-w-[200px] mx-auto">
                    Be the first sister to leave a gentle, supportive reply.
                  </p>
                </div>
              ) : (
                comments.map((c) => renderComment(c))
              )}
            </div>
          </div>
        </div>

        {/* Emoji Picker Popover */}
        {showEmojiPicker && (
          <div className="p-2 bg-[#FAF7F5] border-t border-[#EBE5DF]">
            <EmojiPicker
              onSelectEmoji={(emoji) => setCommentText((prev) => prev + emoji)}
              onClose={() => setShowEmojiPicker(false)}
            />
          </div>
        )}

        {/* Comment Input Footer */}
        <form
          onSubmit={handleSubmitComment}
          className="p-3 bg-white border-t border-[#EBE5DF] space-y-2"
        >
          {/* @mention suggestions while typing */}
          {mentionQuery !== null && (
            <div className="rounded-2xl border border-[#EBE5DF] bg-white shadow-sm overflow-hidden">
              <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-stone-400 flex items-center space-x-1">
                <AtSign className="w-3 h-3" />
                <span>{mentionQuery ? `Tag someone for @${mentionQuery}` : 'Tag a sister'}</span>
              </p>
              {mentionLoading && mentionResults.length === 0 ? (
                <p className="px-3 py-2 text-[11px] text-stone-400">Searching…</p>
              ) : mentionResults.length === 0 ? (
                <p className="px-3 py-2 text-[11px] text-stone-500">
                  No sister found with that username.
                </p>
              ) : (
                mentionResults.map((sis) => (
                  <button
                    key={sis.userId}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertMention(sis);
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 text-left hover:bg-[#FAF7F5] transition-colors"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#FFF0F7] overflow-hidden flex items-center justify-center text-[10px] font-bold text-[#FE6CC5] border border-[#EBE5DF] shrink-0">
                      {sis.avatarUrl ? (
                        <img src={sis.avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        (sis.displayName || '?').charAt(0).toUpperCase()
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-bold text-[#2C2623] truncate">
                        {sis.displayName}
                      </span>
                      <span className="block text-[10px] text-stone-400 truncate">
                        @{sis.username}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          {replyingTo && (
            <div className="flex items-center justify-between px-1 text-[11px] text-stone-500">
              <span className="flex items-center space-x-1">
                <CornerDownRight className="w-3.5 h-3.5" />
                <span>Replying to {replyingTo.authorName}</span>
              </span>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="text-stone-400 hover:text-stone-700"
              >
                Cancel
              </button>
            </div>
          )}

          {replyPhotoPreview && (
            <div className="flex items-center gap-2 px-1">
              <div className="relative">
                <img src={replyPhotoPreview} alt="Photo to send" className="h-16 w-16 rounded-xl object-cover border border-[#EBE5DF]" />
                <button
                  type="button"
                  onClick={clearReplyPhoto}
                  aria-label="Remove photo"
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-stone-800 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <span className="text-[11px] text-stone-400">Photo will be sent with your reply</span>
            </div>
          )}

          <div className="flex items-center space-x-2">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pickReplyPhoto(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className={`p-1.5 transition-colors ${replyPhoto ? 'text-[#FE6CC5]' : 'text-stone-400 hover:text-[#FE6CC5]'}`}
              title="Add a photo"
              aria-label="Add a photo"
            >
              <ImageIcon className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className={`p-1.5 transition-colors ${
                showEmojiPicker ? 'text-[#FE6CC5]' : 'text-stone-400 hover:text-[#FE6CC5]'
              }`}
              title="Add emoji"
            >
              <Smile className="w-5 h-5" />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={commentText}
              onChange={(e) => {
                const value = e.target.value.slice(0, 1000);
                setCommentText(value);
                syncMention(value, e.target.selectionStart);
              }}
              onClick={(e) => syncMention(commentText, (e.target as HTMLInputElement).selectionStart)}
              onKeyUp={(e) => syncMention(commentText, (e.target as HTMLInputElement).selectionStart)}
              onBlur={() => setTimeout(() => setMentionQuery(null), 150)}
              placeholder={
                replyingTo ? `Replying to ${replyingTo.authorName}...` : 'Write a kind reply...'
              }
              className="flex-1 px-4 py-2 bg-[#FAF7F5] border border-[#EBE5DF] rounded-full text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
            />
            <button
              type="submit"
              disabled={(!commentText.trim() && !replyPhoto) || submitting}
              className="w-8 h-8 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5 -ml-0.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
