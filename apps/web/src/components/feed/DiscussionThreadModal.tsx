'use client';

import React, { useState, useEffect } from 'react';
import { Post, Comment } from '@/lib/types';
import { apiRequest } from '@/lib/api';
import {
  X,
  MessageCircle,
  Heart,
  Share2,
  Send,
  Sparkles,
  Shield,
  HelpCircle,
  CornerDownRight,
  Loader2,
  Check,
} from 'lucide-react';
import CommunityNoteCard from '../notes/CommunityNoteCard';

interface DiscussionThreadModalProps {
  post: Post | null;
  isOpen: boolean;
  onClose: () => void;
  onPostUpdated?: (updatedPost: Post) => void;
  onOpenNotesQueue?: () => void;
}

export function DiscussionThreadModal({
  post,
  isOpen,
  onClose,
  onPostUpdated,
  onOpenNotesQueue,
}: DiscussionThreadModalProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{ id: string; authorName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hugSending, setHugSending] = useState(false);
  const [hugSentToast, setHugSentToast] = useState(false);

  useEffect(() => {
    if (isOpen && post) {
      fetchComments();
    } else {
      setComments([]);
      setCommentText('');
      setReplyingTo(null);
      setError(null);
    }
  }, [isOpen, post?.id]);

  const fetchComments = async () => {
    if (!post) return;
    setLoading(true);
    try {
      const data = await apiRequest<Comment[]>(`/posts/${post.id}/comments`);
      setComments(data);
    } catch (err: any) {
      console.error('Failed to load comments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !commentText.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const newComment = await apiRequest<Comment>(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          content: commentText.trim(),
          parentCommentId: replyingTo?.id,
          isAnonymous,
        }),
      });

      // Update local comment tree
      if (replyingTo) {
        setComments((prev) =>
          prev.map((c) => {
            if (c.id === replyingTo.id) {
              return {
                ...c,
                replies: [...(c.replies || []), newComment],
              };
            }
            return c;
          }),
        );
      } else {
        setComments((prev) => [...prev, newComment]);
      }

      setCommentText('');
      setReplyingTo(null);

      // Notify parent to increment commentsCount on post
      if (onPostUpdated) {
        onPostUpdated({
          ...post,
          commentsCount: post.commentsCount + 1,
        });
      }
    } catch (err: any) {
      setError(err.message || 'Failed to post reply. Please sign in to participate.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendHug = async () => {
    if (!post || hugSending) return;
    setHugSending(true);
    try {
      const result = await apiRequest<any>(`/posts/${post.id}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ reactionType: 'hug_support' }),
      });

      if (onPostUpdated) {
        onPostUpdated({
          ...post,
          hugsCount: result.hugsCount,
          hasSentHug: result.hasSentHug,
        });
      }

      setHugSentToast(true);
      setTimeout(() => setHugSentToast(false), 3000);
    } catch (err: any) {
      console.error('Failed to send hug:', err);
    } finally {
      setHugSending(false);
    }
  };

  const handleLikeComment = async (commentId: string) => {
    try {
      const res = await apiRequest<{ commentId: string; likesCount: number }>(
        `/posts/comments/${commentId}/like`,
        { method: 'POST' },
      );

      setComments((prev) =>
        prev.map((c) => {
          if (c.id === commentId) {
            return { ...c, likesCount: res.likesCount };
          }
          if (c.replies) {
            return {
              ...c,
              replies: c.replies.map((r) =>
                r.id === commentId ? { ...r, likesCount: res.likesCount } : r,
              ),
            };
          }
          return c;
        }),
      );
    } catch (err) {
      console.error('Failed to like comment:', err);
    }
  };

  if (!isOpen || !post) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#FAF7F5] rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EBE5DF] bg-[#FAF7F5]/90 backdrop-blur-sm sticky top-0 z-10">
          <div className="flex items-center space-x-2">
            <span className="text-xl">🌸</span>
            <div>
              <h2 className="font-serif text-lg font-bold text-[#2C2623]">The Thread</h2>
              <p className="text-xs text-stone-500">
                Discussion with{' '}
                {post.isAnonymous ? 'an Anonymous Sister' : post.author?.displayName || 'Sister'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-200/50 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Thread Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Hero Post Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#EBE5DF] shadow-sm space-y-4">
            <div className="flex items-center space-x-3">
              {post.isAnonymous ? (
                <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-700 font-semibold shadow-inner">
                  🎭
                </div>
              ) : post.author?.avatarUrl ? (
                <img
                  src={post.author.avatarUrl}
                  alt={post.author.displayName}
                  className="w-10 h-10 rounded-full object-cover border border-stone-200"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#EFE9E4] flex items-center justify-center text-[#2C2623] font-semibold">
                  {post.author?.displayName?.charAt(0) || 'S'}
                </div>
              )}
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-semibold text-[#2C2623] text-sm sm:text-base">
                    {post.isAnonymous ? 'Anonymous Sister' : post.author?.displayName}
                  </h3>
                  {post.isAnonymous && (
                    <span className="text-[11px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded-full font-medium border border-rose-200/60">
                      Anonymous
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-400">
                  {new Date(post.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            {/* Post Content */}
            <p className="text-[#2C2623] text-sm sm:text-base whitespace-pre-wrap leading-relaxed">
              {post.content}
            </p>

            {/* Tags */}
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {post.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="text-xs font-medium text-stone-600 bg-stone-100/90 px-2.5 py-1 rounded-full border border-stone-200/80"
                  >
                    #{tag.name}
                  </span>
                ))}
              </div>
            )}

            {/* Community Notes */}
            {post.communityNotes && post.communityNotes.length > 0 && (
              <div className="mt-2">
                <CommunityNoteCard
                  note={post.communityNotes[0]}
                  onOpenRating={onOpenNotesQueue}
                />
              </div>
            )}
          </div>

          {/* Holding Space / Support Panel */}
          <div className="flex items-center justify-between bg-white rounded-2xl p-4 border border-[#EBE5DF] shadow-sm">
            <div className="flex items-center space-x-3">
              <span className="text-2xl animate-pulse">🤗</span>
              <div>
                <p className="text-xs sm:text-sm font-medium text-[#2C2623]">
                  {post.hugsCount > 0 ? (
                    <>
                      <strong className="text-[#FE6CC5]">{post.hugsCount} hugs sent</strong> — sisters are holding space today.
                    </>
                  ) : (
                    'Be the first to hold space and send a warm hug.'
                  )}
                </p>
                <p className="text-[11px] text-stone-400">
                  {post.likesCount} loves · {post.commentsCount} replies
                </p>
              </div>
            </div>
            <button
              onClick={handleSendHug}
              disabled={hugSending}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all shadow-sm ${
                post.hasSentHug
                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80'
              }`}
            >
              <span>🤗</span>
              <span>{post.hasSentHug ? 'Hugged' : 'Send Hug'}</span>
            </button>
          </div>

          {/* Toast Notification */}
          {hugSentToast && (
            <div className="flex items-center justify-center space-x-2 p-2.5 bg-rose-50 text-rose-800 rounded-xl text-xs font-medium border border-rose-200/80 animate-fade-in">
              <Check className="w-4 h-4 text-rose-600" />
              <span>Your warm hug was delivered to this sister's heart. 💛</span>
            </div>
          )}

          {/* Comments List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-sm font-bold text-[#5B103F] flex items-center space-x-2">
                <span>Circle Replies</span>
                <span className="text-xs font-sans font-normal text-stone-400">
                  ({comments.length})
                </span>
              </h3>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-10 space-y-2 text-stone-400">
                <Loader2 className="w-6 h-6 animate-spin text-[#FE6CC5]" />
                <p className="text-xs">Gathering circle replies…</p>
              </div>
            ) : comments.length === 0 ? (
              <div className="text-center py-10 px-4 bg-white rounded-2xl border border-dashed border-[#EBE5DF]">
                <span className="text-3xl">☕</span>
                <p className="font-serif text-sm font-semibold text-[#2C2623] mt-2">
                  No replies in this circle yet
                </p>
                <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
                  Share an uplifting word, advice, or simply let this sister know she is heard.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="bg-white rounded-2xl p-4 border border-[#EBE5DF] shadow-sm space-y-3"
                  >
                    {/* Top Level Comment */}
                    <div className="flex items-start space-x-3">
                      {comment.isAnonymous ? (
                        <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center text-xs shadow-inner">
                          🎭
                        </div>
                      ) : comment.author?.avatarUrl ? (
                        <img
                          src={comment.author.avatarUrl}
                          alt={comment.author.displayName}
                          className="w-8 h-8 rounded-full object-cover border border-stone-200"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#EFE9E4] flex items-center justify-center text-xs font-semibold text-[#2C2623]">
                          {comment.author?.displayName?.charAt(0) || 'S'}
                        </div>
                      )}
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-semibold text-[#2C2623]">
                              {comment.isAnonymous ? 'Anonymous Sister' : comment.author?.displayName}
                            </span>
                            {comment.isAnonymous && (
                              <span className="text-[10px] bg-rose-50 text-rose-700 px-1.5 py-0.2 rounded-full">
                                Anonymous
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-stone-400">
                            {new Date(comment.createdAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#2C2623] mt-1 whitespace-pre-wrap leading-relaxed">
                          {comment.content}
                        </p>
                        <div className="flex items-center space-x-4 mt-2 pt-1 border-t border-stone-100">
                          <button
                            onClick={() => handleLikeComment(comment.id)}
                            className="flex items-center space-x-1 text-xs text-stone-400 hover:text-rose-600 transition-colors"
                          >
                            <Heart className="w-3.5 h-3.5" />
                            <span>{comment.likesCount > 0 ? comment.likesCount : ''} Love</span>
                          </button>
                          <button
                            onClick={() =>
                              setReplyingTo({
                                id: comment.id,
                                authorName: comment.isAnonymous
                                  ? 'Anonymous Sister'
                                  : comment.author?.displayName || 'Sister',
                              })
                            }
                            className="flex items-center space-x-1 text-xs text-stone-400 hover:text-[#FE6CC5] transition-colors"
                          >
                            <CornerDownRight className="w-3.5 h-3.5" />
                            <span>Reply</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Nested Replies */}
                    {comment.replies && comment.replies.length > 0 && (
                      <div className="ml-8 pl-3 border-l-2 border-stone-200/90 space-y-3 pt-2">
                        {comment.replies.map((reply) => (
                          <div key={reply.id} className="flex items-start space-x-2.5">
                            {reply.isAnonymous ? (
                              <div className="w-7 h-7 rounded-full bg-rose-100 flex items-center justify-center text-[10px] shadow-inner">
                                🎭
                              </div>
                            ) : reply.author?.avatarUrl ? (
                              <img
                                src={reply.author.avatarUrl}
                                alt={reply.author.displayName}
                                className="w-7 h-7 rounded-full object-cover border border-stone-200"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-[#EFE9E4] flex items-center justify-center text-[10px] font-semibold text-[#2C2623]">
                                {reply.author?.displayName?.charAt(0) || 'S'}
                              </div>
                            )}
                            <div className="flex-1 bg-stone-50 rounded-xl p-2.5 border border-stone-200/70">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-[#2C2623]">
                                  {reply.isAnonymous ? 'Anonymous Sister' : reply.author?.displayName}
                                </span>
                                <span className="text-[10px] text-stone-400">
                                  {new Date(reply.createdAt).toLocaleDateString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <p className="text-xs text-[#2C2623] mt-1 whitespace-pre-wrap leading-relaxed">
                                {reply.content}
                              </p>
                              <div className="flex items-center space-x-3 mt-1.5">
                                <button
                                  onClick={() => handleLikeComment(reply.id)}
                                  className="flex items-center space-x-1 text-[11px] text-stone-400 hover:text-rose-600 transition-colors"
                                >
                                  <Heart className="w-3 h-3" />
                                  <span>{reply.likesCount > 0 ? reply.likesCount : ''} Love</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Composer Bar */}
        <div className="p-4 border-t border-[#EBE5DF] bg-white sticky bottom-0 z-10 space-y-2">
          {replyingTo && (
            <div className="flex items-center justify-between text-xs bg-stone-100 text-stone-600 px-3 py-1.5 rounded-xl border border-stone-200">
              <span className="flex items-center space-x-1">
                <CornerDownRight className="w-3.5 h-3.5 text-[#FE6CC5]" />
                <span>
                  Replying to <strong>{replyingTo.authorName}</strong>
                </span>
              </span>
              <button
                onClick={() => setReplyingTo(null)}
                className="text-stone-400 hover:text-stone-700"
              >
                ✕
              </button>
            </div>
          )}

          {error && (
            <div className="text-xs text-rose-600 bg-rose-50 p-2 rounded-xl border border-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmitComment} className="flex flex-col space-y-2">
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add to the circle, sister…"
              rows={2}
              className="w-full text-xs sm:text-sm p-3 rounded-2xl bg-stone-50 border border-[#EBE5DF] focus:outline-none focus:ring-2 focus:ring-[#FE6CC5]/40 resize-none text-[#2C2623]"
            />
            <div className="flex items-center justify-between">
              {/* Anonymous Toggle */}
              <button
                type="button"
                onClick={() => setIsAnonymous(!isAnonymous)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  isAnonymous
                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 border border-stone-200'
                }`}
              >
                <span>🎭</span>
                <span>{isAnonymous ? 'Masked (Anonymous)' : 'Post with Name'}</span>
              </button>

              <div className="flex items-center space-x-2">
                <button
                  type="submit"
                  disabled={submitting || !commentText.trim()}
                  className="flex items-center space-x-1.5 px-4 py-2 bg-[#FE6CC5] hover:bg-[#E02885] text-white rounded-full text-xs font-semibold shadow-sm shadow-rose-200/50 transition-all disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Send</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
