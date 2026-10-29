'use client';

import React, { useState, useEffect } from 'react';
import { Post, Comment } from '@/lib/types';
import { apiRequest } from '@/lib/api';
import { toast } from '../ui/Toast';
import {
  ArrowLeft,
  Heart,
  Share2,
  Bookmark,
  MoreHorizontal,
  Send,
  Smile,
  CornerDownRight,
  EyeOff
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
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<{ id: string; authorName: string } | null>(null);
  const [isCwRevealed, setIsCwRevealed] = useState(false);

  // Sample seed comments matching Figma
  const defaultComments = [
    {
      id: 'c1',
      author: {
        displayName: 'Maya',
        username: 'mayablooms',
        avatarUrl:
          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face',
        isAnonymous: false,
      },
      content:
        "I've been there too. Those 3am feeds are so lonely. It does get lighter, I promise. Sending you the biggest hug.",
      createdAt: '2h ago',
      topic: 'Motherhood',
      likesCount: 24,
      replies: [
        {
          id: 'c1-reply',
          author: {
            displayName: 'Anonymous',
            username: 'anonymous',
            avatarUrl: null,
            isAnonymous: true,
            isAuthor: true,
          },
          content: 'Thank you Maya, this made me cry in a good way 🥹',
          createdAt: '45m ago',
          likesCount: 6,
        },
      ],
    },
    {
      id: 'c2',
      author: {
        displayName: 'Tolu A.',
        username: 'tolu.a',
        avatarUrl:
          'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&h=150&fit=crop&crop=face',
        isAnonymous: false,
      },
      content:
        "Please be gentle with yourself. If the low days keep piling up, talk to your doctor too. You're doing an amazing job.",
      createdAt: '30m ago',
      likesCount: 24,
      replies: [],
    },
  ];

  useEffect(() => {
    if (isOpen && post) {
      setIsCwRevealed(!post.contentWarning);
      fetchComments();
    } else {
      setComments([]);
      setCommentText('');
      setReplyingTo(null);
    }
  }, [isOpen, post?.id]);

  const fetchComments = async () => {
    if (!post) return;
    try {
      const data = await apiRequest<Comment[]>(`/posts/${post.id}/comments`);
      if (data && data.length > 0) {
        setComments(data);
      } else {
        setComments(defaultComments);
      }
    } catch {
      setComments(defaultComments);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !commentText.trim()) return;

    const newC = {
      id: `comm-${Date.now()}`,
      author: {
        displayName: 'You',
        username: 'you',
        avatarUrl: null,
        isAnonymous: false,
      },
      content: commentText.trim(),
      createdAt: 'Just now',
      likesCount: 1,
      replies: [],
    };

    if (replyingTo) {
      setComments((prev) =>
        prev.map((c) => (c.id === replyingTo.id ? { ...c, replies: [...(c.replies || []), newC] } : c))
      );
    } else {
      setComments((prev) => [...prev, newC]);
    }

    setCommentText('');
    setReplyingTo(null);
  };

  if (!isOpen || !post) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overflow-hidden">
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
            onClick={() => toast('More options', 'info')}
            className="p-1 text-stone-400 hover:text-stone-700 rounded-full"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Thread Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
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
                <p className="text-xs font-bold text-[#2C2623]">
                  {post.isAnonymous ? 'Anonymous' : post.author.displayName}
                </p>
                <p className="text-[11px] text-stone-500">
                  {!post.isAnonymous && `@${post.author.username} · `}
                  2h ago · Motherhood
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
                <p className="text-xs sm:text-sm text-[#2C2623] leading-relaxed whitespace-pre-line">
                  {post.content}
                </p>

                {post.mediaUrls && post.mediaUrls.length > 0 && (
                  <div className="rounded-2xl overflow-hidden border border-[#EBE5DF] max-h-72">
                    <img
                      src={post.mediaUrls[0]}
                      alt=""
                      className="w-full h-full object-cover"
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
                  <span className="flex items-center space-x-1.5">
                    <Heart className="w-4 h-4 text-[#FE6CC5]" />
                    <span>{post.likesCount || 24}</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="font-semibold">{post.commentsCount || 14}</span>
                    <span>comments</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <Share2 className="w-4 h-4" />
                    <span>6</span>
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
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl p-4 border border-[#EBE5DF] space-y-2.5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-full overflow-hidden bg-stone-100 border border-[#EBE5DF]">
                        {c.author.avatarUrl ? (
                          <img
                            src={c.author.avatarUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-bold text-stone-700">
                            {c.author.displayName.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center space-x-1.5">
                          <p className="text-xs font-bold text-[#2C2623]">{c.author.displayName}</p>
                          <p className="text-[10px] text-stone-400">@{c.author.username}</p>
                        </div>
                        <p className="text-[10px] text-stone-400">{c.createdAt} · Motherhood</p>
                      </div>
                    </div>
                    <button type="button" className="text-stone-300 hover:text-stone-600">
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-stone-800 leading-relaxed">{c.content}</p>

                  <div className="flex items-center space-x-4 text-xs text-stone-400 pt-1">
                    <button
                      type="button"
                      className="flex items-center space-x-1 hover:text-[#FE6CC5]"
                    >
                      <Heart className="w-3.5 h-3.5 text-[#FE6CC5]" />
                      <span>{c.likesCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyingTo({ id: c.id, authorName: c.author.displayName })}
                      className="hover:text-stone-700 font-medium"
                    >
                      Reply
                    </button>
                  </div>

                  {/* Nested Replies */}
                  {c.replies && c.replies.length > 0 && (
                    <div className="pl-4 pt-2 border-l-2 border-[#FCE7F3] space-y-2 mt-2">
                      {c.replies.map((reply: any) => (
                        <div key={reply.id} className="space-y-1">
                          <div className="flex items-center space-x-1.5">
                            <span className="text-xs font-bold text-[#2C2623]">
                              {reply.author.displayName}
                            </span>
                            {reply.author.isAuthor && (
                              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[#FFF0F7] text-[#FE6CC5] border border-[#FCE7F3]">
                                Author
                              </span>
                            )}
                            <span className="text-[10px] text-stone-400">{reply.createdAt}</span>
                          </div>
                          <p className="text-xs text-stone-800">{reply.content}</p>
                          <div className="flex items-center space-x-3 text-xs text-stone-400 pt-0.5">
                            <span className="flex items-center space-x-1">
                              <Heart className="w-3.5 h-3.5 text-[#FE6CC5]" />
                              <span>{reply.likesCount}</span>
                            </span>
                            <span className="hover:text-stone-700 cursor-pointer">Reply</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Comment Input Footer */}
        <form
          onSubmit={handleSubmitComment}
          className="p-3 bg-white border-t border-[#EBE5DF] flex items-center space-x-2"
        >
          <button
            type="button"
            onClick={() => setCommentText((prev) => prev + ' 💛')}
            className="p-1.5 text-stone-400 hover:text-[#FE6CC5] transition-colors"
          >
            <Smile className="w-5 h-5" />
          </button>
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={
              replyingTo ? `Replying to ${replyingTo.authorName}...` : 'Write a kind reply...'
            }
            className="flex-1 px-4 py-2 bg-[#FAF7F5] border border-[#EBE5DF] rounded-full text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
          />
          <button
            type="submit"
            disabled={!commentText.trim()}
            className="w-8 h-8 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5 -ml-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
