'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  CornerDownRight,
  Image as ImageIcon,
  MessageCircle,
  Pencil,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { Trend, TrendComment } from '../../../lib/types';
import { apiRequest } from '../../../lib/api';
import { useAuthStore } from '../../../lib/auth-store';
import { uploadMediaAsset } from '../../../lib/upload';
import { timeAgo } from '../../../lib/time';
import { useRefreshOnReturn } from '../../../lib/useRefreshOnReturn';
import { RichText } from '../../../components/feed/RichText';
import { AppSidebar } from '../../../components/layout/AppSidebar';
import AuthModal from '../../../components/auth/AuthModal';
import { BunnyLoader } from '../../../components/ui/BunnyLoader';
import { toast } from '../../../components/ui/Toast';

/** Walk the one-level reply tree and update a single comment. */
function updateCommentInTree(
  comments: TrendComment[],
  id: string,
  updater: (comment: TrendComment) => TrendComment,
): TrendComment[] {
  return comments.map((c) => {
    if (c.id === id) return updater(c);
    if (Array.isArray(c.replies) && c.replies.some((r) => r.id === id)) {
      return { ...c, replies: c.replies.map((r) => (r.id === id ? updater(r) : r)) };
    }
    return c;
  });
}

export default function TrendDetailPage() {
  const params = useParams();
  const trendId = String(params?.id || '');
  const { isAuthenticated, isReady, openAuthModal } = useAuthStore();

  const [trend, setTrend] = useState<Trend | null>(null);
  const [loading, setLoading] = useState(true);

  const [comments, setComments] = useState<TrendComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<{ id: string; name: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [replyPhoto, setReplyPhoto] = useState<File | null>(null);
  const [replyPhotoPreview, setReplyPhotoPreview] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadTrend = useCallback(
    async (silent = false) => {
      if (!trendId) return;
      if (!silent) setLoading(true);
      try {
        const res = await apiRequest<Trend>(`/trends/${encodeURIComponent(trendId)}`);
        setTrend(res?.id ? res : null);
      } catch {
        if (!silent) setTrend(null);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [trendId],
  );

  const loadComments = useCallback(
    async (silent = false) => {
      if (!trendId) return;
      if (!silent) setLoadingComments(true);
      try {
        const res = await apiRequest<TrendComment[]>(
          `/trends/${encodeURIComponent(trendId)}/comments`,
        );
        setComments(Array.isArray(res) ? res : []);
      } catch {
        if (!silent) setComments([]);
      } finally {
        if (!silent) setLoadingComments(false);
      }
    },
    [trendId, isAuthenticated],
  );

  useEffect(() => {
    void loadTrend();
    void loadComments();
  }, [loadTrend, loadComments]);

  // iPhone resumes the PWA from memory: refresh the story and its comments.
  useRefreshOnReturn(() => {
    void loadTrend(true);
    void loadComments(true);
  }, { enabled: Boolean(trendId) });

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trend || (!commentText.trim() && !replyPhoto) || submitting) return;
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }

    setSubmitting(true);
    try {
      const mediaUrl = replyPhoto ? await uploadMediaAsset(replyPhoto, 'posts') : undefined;
      const created = await apiRequest<TrendComment & { hiddenForReview?: boolean }>(
        `/trends/${encodeURIComponent(trendId)}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({
            content: commentText.trim(),
            mediaUrl,
            parentCommentId: replyingTo?.id || undefined,
          }),
        },
      );

      setCommentText('');
      clearReplyPhoto();
      setReplyingTo(null);
      await loadComments(true);
      setTrend((prev) =>
        prev ? { ...prev, commentsCount: (prev.commentsCount || 0) + 1 } : prev,
      );
      toast(
        created?.hiddenForReview
          ? 'Thank you, Bloomer. A moderator will take a gentle look before this appears.'
          : 'Comment posted',
        'success',
      );
    } catch (err: any) {
      toast(err.message || 'Could not post your comment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const startEditing = (comment: TrendComment) => {
    setEditingId(comment.id);
    setEditText(comment.content);
  };

  const saveEdit = async (commentId: string) => {
    if (!editText.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      const updated = await apiRequest<TrendComment & { hiddenForReview?: boolean }>(
        `/trends/comments/${encodeURIComponent(commentId)}`,
        { method: 'PATCH', body: JSON.stringify({ content: editText.trim() }) },
      );
      setComments((prev) =>
        updateCommentInTree(prev, commentId, (c) => ({ ...c, ...updated })),
      );
      setEditingId(null);
      setEditText('');
      if (updated?.hiddenForReview) await loadComments(true);
      toast('Comment updated', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not update your comment.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const renderComment = (c: TrendComment, isReply = false) => (
    <div
      key={c.id}
      className={
        isReply
          ? 'space-y-1.5'
          : 'space-y-2.5 rounded-2xl border border-[#EBE5DF] bg-white p-4 shadow-sm'
      }
    >
      <div className="flex items-center space-x-2.5">
        <div
          className={`${
            isReply ? 'h-6 w-6' : 'h-8 w-8'
          } shrink-0 overflow-hidden rounded-full border border-[#EBE5DF] bg-stone-100`}
        >
          {c.author.avatarUrl ? (
            <img src={c.author.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-bold text-stone-700">
              {(c.author.displayName || 'S').charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <p className={`${isReply ? 'text-[11px]' : 'text-xs'} font-bold text-[#2C2623]`}>
              {c.author.displayName}
            </p>
            <p className="truncate text-[10px] text-stone-400">@{c.author.username}</p>
          </div>
          <p className="text-[10px] text-stone-400">
            {timeAgo(c.createdAt)}
            {c.editedAt && <span> · edited</span>}
          </p>
        </div>
      </div>

      {editingId === c.id ? (
        <div className="space-y-2">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value.slice(0, 1000))}
            rows={3}
            className="w-full resize-none rounded-xl border border-[#FE6CC5] bg-[#FFFAFD] p-2.5 text-xs text-stone-800 focus:outline-none"
          />
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => saveEdit(c.id)}
              disabled={savingEdit || !editText.trim()}
              className="rounded-full bg-[#FE6CC5] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#E02885] disabled:opacity-50"
            >
              {savingEdit ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setEditText('');
              }}
              className="rounded-full bg-[#FAF5F0] px-3 py-1 text-[11px] font-bold text-stone-600 hover:bg-[#EFE8E1]"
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
              className="whitespace-pre-line text-xs leading-relaxed text-stone-800"
            />
          )}
          {c.mediaUrl && (
            <a href={c.mediaUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block">
              <img
                src={c.mediaUrl}
                alt="Photo shared in a comment"
                loading="lazy"
                className="block max-h-[70vh] w-auto max-w-full rounded-2xl border border-[#EBE5DF] object-contain"
              />
            </a>
          )}
        </>
      )}

      <div className="flex items-center space-x-4 pt-1 text-xs text-stone-400">
        <button
          type="button"
          onClick={() => setReplyingTo({ id: c.id, name: c.author.displayName })}
          className="flex items-center space-x-1 font-medium hover:text-stone-700"
        >
          <CornerDownRight className="h-3 w-3" />
          <span>Reply</span>
        </button>
        {c.isMine && editingId !== c.id && (
          <button
            type="button"
            onClick={() => startEditing(c)}
            className="flex items-center space-x-1 font-medium hover:text-[#5B103F]"
          >
            <Pencil className="h-3 w-3" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {!isReply && c.replies && c.replies.length > 0 && (
        <div className="mt-2 space-y-3 border-l-2 border-[#FCE7F3] pl-4 pt-2">
          {c.replies.map((reply) => renderComment(reply, true))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex justify-center">
      <AuthModal />
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-24">
        <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center space-x-3">
          <Link
            href="/explore"
            className="rounded-full p-1.5 text-stone-600 transition-colors hover:bg-stone-100 hover:text-[#5B103F]"
            aria-label="Back to Explore"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="font-sans text-lg font-bold text-[#1A1A1A]">Trends for you</h1>
        </header>

        {loading ? (
          <BunnyLoader label="Bunny is fetching today's story…" />
        ) : !trend ? (
          <div className="space-y-3 px-6 py-16 text-center">
            <h2 className="text-sm font-bold text-[#2C2623]">This story isn't available</h2>
            <p className="text-xs text-stone-500">
              It may have been removed, or the link has changed.
            </p>
            <Link
              href="/explore"
              className="inline-block rounded-full bg-[#FE6CC5] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#e855b0]"
            >
              Back to Explore
            </Link>
          </div>
        ) : (
          <article className="flex flex-col">
            {trend.imageUrl && (
              <div className="relative w-full overflow-hidden bg-[#FAF5F0]">
                <img
                  src={trend.imageUrl}
                  alt={trend.title}
                  className="block h-auto max-h-[520px] w-full object-contain"
                />
                {trend.imageCredit && (
                  <span className="absolute bottom-2 right-2 rounded-full bg-black/35 px-2.5 py-1 text-[9px] font-medium text-white/90 backdrop-blur-sm">
                    {trend.imageCreditUrl ? (
                      <a href={trend.imageCreditUrl} target="_blank" rel="noopener noreferrer">
                        Photo: {trend.imageCredit}
                      </a>
                    ) : (
                      `Photo: ${trend.imageCredit}`
                    )}
                  </span>
                )}
              </div>
            )}

            <div className="space-y-4 px-5 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/explore"
                  className="inline-flex items-center space-x-1 rounded-full bg-[#FFF0F7] px-2.5 py-1 text-[10px] font-bold tracking-wide text-[#B5176F]"
                >
                  <span aria-hidden="true">{trend.categoryEmoji}</span>
                  <span>{trend.categoryLabel}</span>
                </Link>
                <span className="text-[10px] text-stone-400">{timeAgo(trend.publishedAt)}</span>
                <span className="flex items-center space-x-1 text-[10px] text-stone-400">
                  <MessageCircle className="h-3 w-3" />
                  <span>{trend.commentsCount}</span>
                </span>
              </div>

              <h2 className="font-serif text-2xl font-bold leading-snug text-[#2C2623]">
                {trend.title}
              </h2>

              <div className="space-y-3">
                {trend.summary
                  .split(/\n{2,}/)
                  .map((paragraph) => paragraph.trim())
                  .filter(Boolean)
                  .map((paragraph, index) => (
                    <RichText
                      key={index}
                      text={paragraph}
                      className="whitespace-pre-line text-sm leading-relaxed text-stone-700"
                    />
                  ))}
              </div>

              {(trend.sourceUrl || trend.imageCredit) && (
                <div className="space-y-3 rounded-2xl border border-[#EBE5DF] bg-[#FAF7F5] p-4">
                  {trend.sourceUrl && (
                    <a
                      href={trend.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-full bg-[#5B103F] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#460c31]"
                    >
                      <span>
                        View the original{trend.sourceName ? ` at ${trend.sourceName}` : ''}
                      </span>
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                  {trend.imageCredit && (
                    <p className="text-[10px] leading-relaxed text-stone-400">
                      Photo credit:{' '}
                      {trend.imageCreditUrl ? (
                        <a
                          href={trend.imageCreditUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-stone-600 hover:underline"
                        >
                          {trend.imageCredit}
                        </a>
                      ) : (
                        <span className="font-semibold text-stone-600">{trend.imageCredit}</span>
                      )}
                      {trend.sourceName && trend.sourceUrl && (
                        <>
                          {' · '}Story via{' '}
                          <a
                            href={trend.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-stone-600 hover:underline"
                          >
                            {trend.sourceName}
                          </a>
                        </>
                      )}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center space-x-1.5 pt-1 text-[11px] font-semibold text-[#5B103F]">
                <Sparkles className="h-3.5 w-3.5 text-[#FE6CC5]" />
                <span>Picked for you by the Ease &amp; Bloom edit</span>
              </div>
            </div>

            {/* Conversation */}
            <section className="space-y-3 border-t border-[#F0ECE7] bg-[#FFFBFE] px-4 py-5">
              <div className="flex items-center justify-between px-1">
                <h3 className="font-serif text-base font-bold text-[#2C2623]">
                  Bloomers are talking
                </h3>
                <span className="text-[10px] text-stone-400">
                  {trend.commentsCount} {trend.commentsCount === 1 ? 'comment' : 'comments'}
                </span>
              </div>

              {isReady && !isAuthenticated ? (
                <div className="rounded-2xl border border-[#EBE5DF] bg-white p-4 text-center">
                  <p className="text-xs font-bold text-[#2C2623]">
                    Sign in to join the conversation
                  </p>
                  <p className="mx-auto max-w-xs pb-3 pt-1 text-[11px] leading-relaxed text-stone-500">
                    Share your take, reply to a sister or add a photo. It is free and always kind
                    here.
                  </p>
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="rounded-full bg-[#FE6CC5] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#E02885]"
                  >
                    Sign in
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="space-y-2 rounded-2xl border border-[#EBE5DF] bg-white p-3 shadow-sm"
                >
                  {replyingTo && (
                    <div className="flex items-center justify-between rounded-full bg-[#FFF0F7] px-3 py-1.5 text-[11px] text-[#B5176F]">
                      <span className="truncate">
                        Replying to {replyingTo.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyingTo(null)}
                        className="font-bold hover:text-[#5B103F]"
                        aria-label="Cancel reply"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {replyPhotoPreview && (
                    <div className="relative inline-block">
                      <img
                        src={replyPhotoPreview}
                        alt="Your photo"
                        className="h-24 w-24 rounded-xl border border-[#EBE5DF] object-cover"
                      />
                      <button
                        type="button"
                        onClick={clearReplyPhoto}
                        className="absolute -right-1.5 -top-1.5 rounded-full bg-[#5B103F] p-1 text-white shadow-sm"
                        aria-label="Remove photo"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}

                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value.slice(0, 1000))}
                    rows={3}
                    placeholder={
                      replyingTo
                        ? `Write a gentle reply to ${replyingTo.name}…`
                        : 'What do you think, Bloomer?'
                    }
                    className="w-full resize-none rounded-xl border border-[#EBE5DF] bg-[#FAF7F5] p-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-[#FE6CC5] focus:outline-none"
                  />

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1">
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
                        className="flex items-center space-x-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-stone-500 transition-colors hover:bg-[#FAF5F0] hover:text-[#5B103F]"
                      >
                        <ImageIcon className="h-4 w-4" />
                        <span>Photo</span>
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={submitting || (!commentText.trim() && !replyPhoto)}
                      className="flex items-center space-x-1.5 rounded-full bg-[#FE6CC5] px-4 py-2 text-[11px] font-bold text-white transition-colors hover:bg-[#E02885] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{submitting ? 'Sending…' : 'Post'}</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {loadingComments && comments.length === 0 ? (
                  <BunnyLoader compact label="Bunny is fetching the conversation…" />
                ) : comments.length === 0 ? (
                  <div className="space-y-1 rounded-2xl border border-[#EBE5DF] bg-white py-8 text-center">
                    <p className="text-xs font-bold text-[#2C2623]">No comments yet</p>
                    <p className="mx-auto max-w-[220px] text-[11px] text-stone-500">
                      Be the first sister to share a warm thought on today's story.
                    </p>
                  </div>
                ) : (
                  comments.map((c) => renderComment(c))
                )}
              </div>
            </section>
          </article>
        )}
      </div>
    </div>
  );
}
