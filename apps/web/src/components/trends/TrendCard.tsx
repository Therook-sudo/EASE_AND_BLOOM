'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { Trend } from '../../lib/types';
import { timeAgo } from '../../lib/time';

function CategoryPill({ trend, onImage = false }: { trend: Trend; onImage?: boolean }) {
  return (
    <span
      className={`inline-flex items-center space-x-1 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide ${
        onImage
          ? 'bg-white/90 text-[#5B103F] backdrop-blur-sm shadow-sm'
          : 'bg-[#FFF0F7] text-[#B5176F]'
      }`}
    >
      <span aria-hidden="true">{trend.categoryEmoji}</span>
      <span>{trend.categoryLabel}</span>
    </span>
  );
}

/** Photo credit as plain text (creator, site and licence). Never a link: members stay in the app. */
function ImageCredit({ trend, overlay = false }: { trend: Trend; overlay?: boolean }) {
  if (!trend.imageCredit) return null;
  const label = `Photo: ${trend.imageCredit}${trend.imageLicense ? ` · ${trend.imageLicense}` : ''}`;
  if (overlay) {
    return (
      <span className="absolute bottom-2 right-2 max-w-[85%] truncate rounded-full bg-black/45 px-2 py-0.5 text-[9px] font-medium text-white/90 backdrop-blur-sm">
        {label}
      </span>
    );
  }
  return <span className="text-[10px] text-stone-400">{label}</span>;
}

/** "From Punch, BBC News" */
function Sources({ trend }: { trend: Trend }) {
  const names = trend.sourceNames || [];
  if (names.length === 0) return null;
  return <span className="truncate">From {names.slice(0, 2).join(', ')}{names.length > 2 ? ' and more' : ''}</span>;
}

/** A small flag on Nigerian stories */
function NigeriaTag({ trend }: { trend: Trend }) {
  if (!trend.isNigerian) return null;
  return (
    <span className="inline-flex items-center rounded-full bg-[#E8F5EC] px-2 py-0.5 text-[10px] font-bold text-[#1F7A43]">
      🇳🇬 Nigeria
    </span>
  );
}

function placeholder(title: string) {
  return (
    <div className="flex h-full min-h-[180px] w-full items-center justify-center bg-gradient-to-br from-[#FFF0F7] to-[#FAF7F5]">
      <span className="text-3xl" aria-hidden="true">
        📰
      </span>
      <span className="sr-only">{title}</span>
    </div>
  );
}

/**
 * The big lead story at the top of a tab, laid out like a magazine cover:
 * photo, category, headline, a taste of the write-up.
 */
export function TrendHero({ trend }: { trend: Trend }) {
  return (
    <Link
      href={`/trends/${trend.id}`}
      className="group block overflow-hidden rounded-3xl border border-[#EBE5DF] bg-white shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="relative w-full overflow-hidden bg-[#FAF5F0]">
        {trend.imageUrl ? (
          <img
            src={trend.imageUrl}
            alt={trend.title}
            className="block h-auto max-h-[420px] w-full object-contain transition-transform duration-500 group-hover:scale-[1.01]"
          />
        ) : (
          placeholder(trend.title)
        )}
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <CategoryPill trend={trend} onImage />
          <NigeriaTag trend={trend} />
        </div>
        <ImageCredit trend={trend} overlay />
      </div>
      <div className="space-y-2 p-4">
        <h3 className="font-serif text-lg font-bold leading-snug text-[#2C2623] group-hover:text-[#5B103F]">
          {trend.title}
        </h3>
        <p className="line-clamp-3 text-xs leading-relaxed text-stone-600">{trend.summary}</p>
        <div className="flex items-center space-x-3 pt-1 text-[10px] text-stone-400">
          <span>{timeAgo(trend.publishedAt)}</span>
          <span className="flex items-center space-x-1">
            <MessageCircle className="h-3 w-3" />
            <span>{trend.commentsCount}</span>
          </span>
          <Sources trend={trend} />
        </div>
      </div>
    </Link>
  );
}

/** Compact row used for the rest of a tab and for the For You mix. */
export function TrendRow({ trend }: { trend: Trend }) {
  return (
    <Link
      href={`/trends/${trend.id}`}
      className="group flex items-start space-x-3 rounded-2xl border border-[#EBE5DF] bg-white p-3 shadow-sm transition-colors hover:border-[#F3B8D4] hover:bg-[#FFFBFE]"
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <CategoryPill trend={trend} />
          <NigeriaTag trend={trend} />
        </div>
        <h4 className="line-clamp-2 font-sans text-sm font-bold leading-snug text-[#2C2623] group-hover:text-[#5B103F]">
          {trend.title}
        </h4>
        <p className="line-clamp-2 text-[11px] leading-relaxed text-stone-500">{trend.summary}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[10px] text-stone-400">
          <span>{timeAgo(trend.publishedAt)}</span>
          <span className="flex items-center space-x-1">
            <MessageCircle className="h-3 w-3" />
            <span>{trend.commentsCount}</span>
          </span>
          <Sources trend={trend} />
          {trend.imageCredit && <ImageCredit trend={trend} />}
        </div>
      </div>
      <div className="relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-xl bg-[#FAF5F0] sm:h-24 sm:w-24">
        {trend.imageUrl ? (
          <img
            src={trend.imageUrl}
            alt={trend.title}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
          />
        ) : (
          placeholder(trend.title)
        )}
      </div>
    </Link>
  );
}
