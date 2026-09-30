'use client';

import React from 'react';
import { ShieldCheck, ExternalLink, Quote, ThumbsUp, Check, BookOpen } from 'lucide-react';
import { CommunityNote } from '../../lib/types';

interface Props {
  note: CommunityNote;
  quotedClaim?: string;
  onOpenRating?: (note: CommunityNote) => void;
}

export default function CommunityNoteCard({ note, quotedClaim, onOpenRating }: Props) {
  // Extract domain name for the evidence chip
  const getDomain = (url: string) => {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./, '');
      if (host.includes('mayoclinic.org')) return 'Mayo Clinic';
      if (host.includes('nhs.uk')) return 'NHS UK';
      if (host.includes('ncbi.nlm.nih.gov') || host.includes('pubmed')) return 'PubMed (NIH)';
      if (host.includes('who.int')) return 'WHO';
      return host;
    } catch {
      return 'Clinical Evidence';
    }
  };

  const domainLabel = getDomain(note.sourceUrl);
  const consensusPercentage = note.helpfulPercentage ?? note.helpfulScore ?? 94;

  return (
    <div className="mt-3.5 rounded-2xl border border-stone-200/90 dark:border-stone-800 bg-white/95 dark:bg-stone-900/90 p-4 shadow-sm relative transition-all">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 px-2.5 py-1 rounded-full text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-bloom-terracotta" />
            <span>Community Context</span>
          </div>
          <span className="hidden sm:inline-block text-[11px] text-bloom-muted">
            • Verified by sisters
          </span>
        </div>

        {/* Consensus Pill */}
        <div
          className="flex items-center gap-1 bg-bloom-blush/60 dark:bg-stone-800 px-2.5 py-0.5 rounded-full"
          title="Community reviewers in agreement"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-bloom-terracotta"></span>
          <span className="text-[11px] text-bloom-wine dark:text-bloom-blush font-medium">
            {consensusPercentage}% consensus
          </span>
        </div>
      </div>

      {/* Quoted Claim Callout (if available) */}
      {quotedClaim && (
        <div className="bg-bloom-bg/80 dark:bg-stone-800/60 rounded-xl p-3 mb-3 relative overflow-hidden border border-stone-200/60 dark:border-stone-800">
          <div className="flex items-start gap-2">
            <Quote className="w-4 h-4 text-bloom-terracotta shrink-0 mt-0.5 opacity-80" />
            <p className="text-xs text-stone-700 dark:text-stone-300 italic leading-relaxed">
              &ldquo;{quotedClaim}&rdquo;
            </p>
          </div>
        </div>
      )}

      {/* Note Body (Empathetic Medical Guidance) */}
      <div className="mb-3.5 text-xs text-stone-800 dark:text-stone-200 leading-relaxed whitespace-pre-line">
        {note.summary}
      </div>

      {/* Peer-Reviewed Evidence Link Chips */}
      <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-stone-100 dark:border-stone-800">
        <div className="flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-bloom-muted" />
          <span className="text-[10px] text-bloom-muted uppercase tracking-wider font-semibold">
            Evidence:
          </span>
          <a
            href={note.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-bloom-blush hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-[11px] font-medium transition-colors"
          >
            <span>{domainLabel}</span>
            <ExternalLink className="w-3 h-3 text-bloom-terracotta" />
          </a>
        </div>

        {/* Strawpoll / Rating Trigger */}
        {onOpenRating && (
          <button
            type="button"
            onClick={() => onOpenRating(note)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-bloom-wine hover:text-bloom-terracotta dark:text-bloom-blush hover:bg-bloom-blush dark:hover:bg-stone-800 transition-colors"
          >
            <ThumbsUp className="w-3 h-3" />
            <span>{note.userRating ? 'Your Rating: ' + (note.userRating === 'HELPFUL' ? 'Helpful' : note.userRating === 'SOMEWHAT_HELPFUL' ? 'Somewhat' : 'Not Quite') : 'Rate this context'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
