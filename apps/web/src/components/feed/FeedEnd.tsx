'use client';

import React from 'react';

interface Props {
  sentinelRef: (el: HTMLElement | null) => void;
  hasMore: boolean;
  loadingMore: boolean;
  failed: boolean;
  onRetry: () => void;
}

/** Bottom of a feed: quietly loads older posts, or says she has seen them all. */
export function FeedEnd({ sentinelRef, hasMore, loadingMore, failed, onRetry }: Props) {
  if (failed) {
    return (
      <div className="py-6 text-center space-y-2">
        <p className="text-xs text-stone-500">Older posts didn&apos;t load.</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-full border border-[#EBE5DF] bg-white text-xs font-semibold text-[#2C2623] hover:bg-[#FAF5F0] transition-colors"
        >
          Try again
        </button>
      </div>
    );
  }

  if (hasMore) {
    return (
      <div ref={sentinelRef} className="py-6 flex justify-center" aria-live="polite">
        {loadingMore && (
          <span className="flex items-center gap-2 text-xs text-stone-400">
            <span className="w-4 h-4 rounded-full border-2 border-[#FFD6EE] border-t-[#FE6CC5] animate-spin" aria-hidden />
            Loading older posts…
          </span>
        )}
      </div>
    );
  }

  return (
    <p className="py-6 text-center text-xs text-stone-400">
      You&apos;re all caught up 🌸
    </p>
  );
}
