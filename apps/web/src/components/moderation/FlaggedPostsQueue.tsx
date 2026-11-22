'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { timeAgo } from '../../lib/time';

interface FlagItem {
  id: string;
  contentId: string;
  category: string;
  tier: 'TIER_1_AUTO_HIDE' | 'TIER_2_FLAG_REVIEW' | string;
  confidenceScore: number;
  reviewerNotes: string | null;
  createdAt: string;
  post: {
    id: string;
    content: string;
    isAnonymous: boolean;
    status: string;
    authorName: string;
    authorHandle: string;
  } | null;
}

type FlagAction = 'restore_post' | 'confirm_removal' | 'dismiss';

/**
 * Posts the automatic safety check hid (Tier 1) or marked (Tier 2), waiting
 * for a person to decide. Without this list they would stay hidden forever.
 */
export function FlaggedPostsQueue({ onCount }: { onCount?: (pending: number) => void }) {
  const [items, setItems] = useState<FlagItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<FlagItem[]>('/moderation/queue');
      const list = Array.isArray(data) ? data : [];
      setItems(list);
      onCount?.(list.length);
    } catch (err: any) {
      setError(err?.message || 'Could not load the flagged posts.');
    } finally {
      setLoading(false);
    }
  }, [onCount]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (item: FlagItem, action: FlagAction) => {
    if (action === 'confirm_removal' && !confirm('Remove this post for everyone?')) return;
    setBusy(item.id);
    try {
      await apiRequest(`/moderation/queue/${item.id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setItems((prev) => {
        const next = (prev || []).filter((i) => i.id !== item.id);
        onCount?.(next.length);
        return next;
      });
      toast(
        action === 'restore_post'
          ? 'Post restored. Everyone can see it again.'
          : action === 'confirm_removal'
            ? 'Post removed.'
            : 'Marked as fine.',
        'success',
      );
    } catch (err: any) {
      toast(err?.message || 'Could not update this post.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const btn = 'px-4 py-2 rounded-full text-xs font-bold transition-colors disabled:opacity-50';

  return (
    <div className="bg-white rounded-3xl p-6 border border-[#EBE5DF] shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#292524]">Flagged by the safety check</h3>
          <p className="text-xs text-[#78716C] mt-1 max-w-2xl leading-relaxed">
            Posts the app caught by itself. <strong>Hidden</strong> posts (for example insults aimed at someone) stay
            hidden until you restore them. <strong>Marked</strong> posts (for example risky health claims) are still
            visible and just need a look. Flagged replies appear in the reports list below.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#EBE5DF] text-xs font-bold text-[#292524] hover:bg-stone-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-[#FFF0ED] border border-[#F5D5C8] text-xs text-[#9A3B22]">{error}</div>
      )}

      {!items ? (
        <p className="text-xs text-[#78716C]">{loading ? 'Loading flagged posts…' : 'No data yet.'}</p>
      ) : items.length === 0 ? (
        <p className="p-5 rounded-2xl bg-[#FAF7F5] text-xs text-[#78716C] text-center">
          Nothing flagged right now.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const hidden = item.tier === 'TIER_1_AUTO_HIDE';
            return (
              <div key={item.id} className="p-4 rounded-2xl border border-[#EBE5DF] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      hidden ? 'bg-[#FFF0ED] text-[#9A3B22]' : 'bg-[#F5ECE9] text-[#C86D51]'
                    }`}
                  >
                    {hidden ? 'Hidden until reviewed' : 'Visible · needs a look'}
                  </span>
                  <span className="text-xs text-[#78716C]">{timeAgo(item.createdAt)}</span>
                </div>

                {item.post ? (
                  <>
                    <p className="text-xs text-[#57534E]">
                      <strong>By:</strong> {item.post.authorName} (@{item.post.authorHandle})
                      {item.post.isAnonymous && <span className="ml-1 text-[#78716C]">· posted anonymously</span>}
                    </p>
                    <div className="p-4 rounded-xl bg-[#FAF7F5] border border-[#EBE5DF] text-sm text-[#292524] whitespace-pre-wrap break-words">
                      {item.post.content}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#78716C] italic">This post no longer exists.</p>
                )}

                {item.reviewerNotes && (
                  <p className="text-xs text-[#78716C]">
                    <strong>Why it was flagged:</strong> {item.reviewerNotes}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {item.post && hidden && (
                    <button
                      type="button"
                      disabled={busy === item.id}
                      onClick={() => act(item, 'restore_post')}
                      className={`${btn} bg-stone-100 text-stone-700 hover:bg-stone-200`}
                    >
                      It&apos;s fine, restore it
                    </button>
                  )}
                  {item.post && !hidden && (
                    <button
                      type="button"
                      disabled={busy === item.id}
                      onClick={() => act(item, 'dismiss')}
                      className={`${btn} bg-stone-100 text-stone-700 hover:bg-stone-200`}
                    >
                      It&apos;s fine
                    </button>
                  )}
                  {item.post && (
                    <button
                      type="button"
                      disabled={busy === item.id}
                      onClick={() => act(item, 'confirm_removal')}
                      className={`${btn} bg-[#5B103F] text-white hover:bg-[#480c32]`}
                    >
                      {hidden ? 'Keep it removed' : 'Remove it'}
                    </button>
                  )}
                  {!item.post && (
                    <button
                      type="button"
                      disabled={busy === item.id}
                      onClick={() => act(item, 'dismiss')}
                      className={`${btn} bg-stone-100 text-stone-700 hover:bg-stone-200`}
                    >
                      Clear
                    </button>
                  )}
                  {item.post && !hidden && (
                    <Link
                      href={`/p/${item.post.id}`}
                      className="text-xs font-semibold text-[#5B103F] underline ml-1"
                    >
                      Open the post
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
