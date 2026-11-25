'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircle, Compass } from 'lucide-react';
import { Trend } from '../../lib/types';
import { timeAgo } from '../../lib/time';

export interface TrendActivity {
  trend: Trend;
  latestComment: {
    id: string;
    content: string;
    hasPhoto: boolean;
    createdAt: string;
    author: { id: string; displayName: string; username: string; avatarUrl?: string | null };
  };
  othersTalking: number;
}

/**
 * Shown in the home feed when members comment on an Explore story:
 * the story, who is talking and the latest comment, with a way into the conversation
 * and on to the rest of today's stories in Explore.
 */
export function TrendActivityCard({ activity }: { activity: TrendActivity }) {
  const { trend, latestComment: c, othersTalking } = activity;
  const who =
    othersTalking > 0
      ? `${c.author.displayName} and ${othersTalking} other${othersTalking === 1 ? '' : 's'} are talking about`
      : `${c.author.displayName} is talking about`;

  return (
    <div className="rounded-3xl border border-[#EBE5DF] bg-white p-4 shadow-sm space-y-3">
      <div className="flex items-center gap-2 text-[11px] font-semibold text-[#5B103F]">
        <MessageCircle className="h-3.5 w-3.5" />
        <span className="truncate">{who} a trend</span>
      </div>

      <Link href={`/trends/${trend.id}`} className="group flex items-start gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#FAF5F0]">
          {trend.imageUrl ? (
            <img src={trend.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xl">{trend.categoryEmoji}</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] font-bold text-[#B5176F]">
            {trend.categoryEmoji} {trend.categoryLabel}
          </span>
          <p className="line-clamp-2 text-sm font-bold leading-snug text-[#2C2623] group-hover:text-[#5B103F]">
            {trend.title}
          </p>
        </div>
      </Link>

      <Link href={`/trends/${trend.id}`} className="flex items-start gap-2.5 rounded-2xl bg-[#FAF7F5] p-3">
        <div className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-[#FFF0F7] flex items-center justify-center text-[11px] font-bold text-[#FE6CC5]">
          {c.author.avatarUrl ? (
            <img src={c.author.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            c.author.displayName.charAt(0).toUpperCase()
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] text-stone-500">
            <span className="font-bold text-[#2C2623]">{c.author.displayName}</span> · {timeAgo(c.createdAt)}
          </p>
          <p className="line-clamp-2 text-xs leading-relaxed text-stone-700">
            {c.content || (c.hasPhoto ? 'Shared a photo' : '')}
          </p>
        </div>
      </Link>

      <div className="flex items-center gap-2">
        <Link
          href={`/trends/${trend.id}`}
          className="flex-1 rounded-full bg-[#FE6CC5] py-2 text-center text-xs font-bold text-white transition-colors hover:bg-[#e855b0]"
        >
          Join the conversation
        </Link>
        <Link
          href="/explore"
          className="flex items-center gap-1 rounded-full border border-[#EBE5DF] px-3.5 py-2 text-xs font-bold text-[#5B103F] transition-colors hover:bg-[#FAF7F5]"
        >
          <Compass className="h-3.5 w-3.5" />
          More trends
        </Link>
      </div>
    </div>
  );
}
