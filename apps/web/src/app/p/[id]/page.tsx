'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useAuthStore } from '../../../lib/auth-store';
import { apiRequest } from '../../../lib/api';
import { Post } from '../../../lib/types';
import { AppSidebar } from '../../../components/layout/AppSidebar';
import AuthModal from '../../../components/auth/AuthModal';
import PostCard from '../../../components/feed/PostCard';
import { GuestGate } from '../../../components/auth/GuestGate';
import { DiscussionThreadModal } from '../../../components/feed/DiscussionThreadModal';
import { ReportContentModal, BlockSisterModal } from '../../../components/modals/SafetyModals';
import { useRefreshOnReturn } from '../../../lib/useRefreshOnReturn';
import { BunnyLoader } from '../../../components/ui/BunnyLoader';

/** One post on its own page: where a shared or copied link lands. */
export default function SinglePostPage() {
  const router = useRouter();
  const params = useParams();
  const postId = String(params?.id || '');
  const { isAuthenticated } = useAuthStore();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [threadOpen, setThreadOpen] = useState(false);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [blockSister, setBlockSister] = useState<{ id: string; name: string } | null>(null);

  const loadPost = useCallback(
    async (silent = false) => {
      if (!postId) return;
      if (!silent) setLoading(true);
      try {
        const res = await apiRequest<Post>(`/posts/${encodeURIComponent(postId)}`);
        setPost(res?.id ? res : null);
      } catch {
        if (!silent) setPost(null);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [postId, isAuthenticated],
  );

  useEffect(() => {
    void loadPost();
  }, [loadPost]);

  // iPhone resumes the PWA instead of reloading: refresh the post and its
  // counters when she comes back to this page.
  useRefreshOnReturn(() => loadPost(true), { enabled: Boolean(postId) });

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex justify-center">
      <AuthModal />
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-24">
        <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center space-x-3">
          <Link
            href="/"
            className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full hover:bg-stone-100 transition-colors"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="font-sans font-bold text-lg text-[#1A1A1A]">Post</h1>
        </header>

        <div className="px-4 py-4">
          {loading ? (
            <BunnyLoader label="Bunny is fetching this post…" />
          ) : !post ? (
            <div className="py-16 px-6 text-center space-y-3">
              <p className="text-base">✨</p>
              <h2 className="text-sm font-bold text-[#2C2623]">This post isn't available</h2>
              <p className="text-xs text-stone-500">It may have been deleted.</p>
              <Link
                href="/"
                className="inline-block px-5 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white font-semibold text-xs transition-colors"
              >
                Go to the home feed
              </Link>
            </div>
          ) : (
            <PostCard
              post={post}
              onPostUpdated={(updated) => setPost(updated)}
              onDeletePost={() => router.push('/')}
              onOpenThread={() => setThreadOpen(true)}
              onOpenDirectMessage={(id) => router.push(`/messages?user=${id}`)}
              onOpenReport={(p) => setReportPost(p)}
              onOpenBlock={(id, name) => setBlockSister({ id, name })}
            />
          )}
          {post && <GuestGate fade={false} className="mt-4" title="Sign up to join the conversation" body="Join Ease & Bloom to see who posted this, read the replies and share your own. It’s free." />}
        </div>
      </div>

      <DiscussionThreadModal
        post={post}
        isOpen={threadOpen && Boolean(post)}
        onClose={() => setThreadOpen(false)}
        onPostUpdated={(updated) => setPost(updated)}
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
        onBlocked={() => router.push('/')}
      />
    </div>
  );
}
