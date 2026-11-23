'use client';

import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { CommunityNote } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { NOTE_KIND_LABEL } from './noteKinds';

interface Props {
  note: CommunityNote;
  quotedClaim?: string;
  onOpenRating?: (note: CommunityNote) => void;
  isInReview?: boolean;
}

type Rating = 'HELPFUL' | 'SOMEWHAT_HELPFUL' | 'NOT_HELPFUL';

/** A friendly name for the source link, e.g. "bbc.com". */
function sourceName(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Source';
  }
}

/**
 * A Community Note under a post: extra context written and rated by members.
 * Notes can be about anything that could mislead (health, news, products,
 * rumours…), not just health claims.
 */
export default function CommunityNoteCard({ note, quotedClaim, isInReview }: Props) {
  const [rated, setRated] = useState<Rating | null>(null);
  const [saving, setSaving] = useState(false);

  const rate = async (rating: Rating) => {
    if (saving) return;
    setSaving(true);
    try {
      await apiRequest(`/notes/${note.id}/rate`, {
        method: 'POST',
        body: JSON.stringify({ rating, reasons: [] }),
      });
      setRated(rating);
      toast('Thanks, your rating was saved.', 'success');
    } catch (err: any) {
      toast(err?.message || 'Could not save your rating.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const ratingButton = (value: Rating, label: string) => (
    <button
      type="button"
      onClick={() => rate(value)}
      disabled={saving || rated !== null}
      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all disabled:cursor-default ${
        rated === value
          ? 'bg-[#5B103F] text-white border-[#5B103F]'
          : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200 disabled:opacity-60'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mt-3 rounded-2xl bg-[#FFF9F6] border border-[#F5E6DC] p-4 text-xs space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-1.5 text-[#5B103F] font-bold">
          <Info className="w-4 h-4 text-[#5B103F] shrink-0" />
          <span>Good to know</span>
          {isInReview && (
            <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
              · In review
            </span>
          )}
        </div>
        {NOTE_KIND_LABEL[note.classification] && (
          <span className="text-[10px] font-semibold text-stone-500">{NOTE_KIND_LABEL[note.classification]}</span>
        )}
      </div>

      {/* Quoted words from the post, if provided */}
      {quotedClaim && (
        <div className="bg-white/80 rounded-xl p-2.5 border border-[#F0DCD0] italic text-stone-700 text-[11px]">
          &ldquo;{quotedClaim}&rdquo;
        </div>
      )}

      {/* The note itself */}
      <p className="text-stone-800 leading-relaxed whitespace-pre-line">{note.summary}</p>

      {/* Its source */}
      {note.sourceUrl && (
        <p className="text-stone-600 text-[11px]">
          <span className="font-semibold text-stone-700">Source: </span>
          <a
            href={note.sourceUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-[#5B103F] underline hover:text-[#FE6CC5] break-all"
          >
            {sourceName(note.sourceUrl)}
          </a>
        </p>
      )}

      {isInReview ? (
        <div className="pt-2 border-t border-[#F0DCD0] space-y-2">
          <p className="text-[11px] text-stone-500">
            Only members who help review notes can see this. Is this note helpful and kind?
          </p>
          <div className="flex items-center space-x-2">
            {ratingButton('HELPFUL', 'Yes')}
            {ratingButton('SOMEWHAT_HELPFUL', 'Somewhat')}
            {ratingButton('NOT_HELPFUL', 'Not quite')}
          </div>
        </div>
      ) : (
        <div className="pt-1 border-t border-[#F0DCD0] text-[11px] text-stone-500">
          Written and rated by members. Not professional advice.
        </div>
      )}
    </div>
  );
}
