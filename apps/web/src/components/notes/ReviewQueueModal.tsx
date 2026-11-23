'use client';

import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, ExternalLink, ThumbsUp, Sparkles, Quote } from 'lucide-react';
import { CommunityNote } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { BunnyLoader } from '../ui/BunnyLoader';
import { NOTE_KIND_LABEL } from './noteKinds';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenRating: (note: CommunityNote) => void;
}

export default function ReviewQueueModal({ isOpen, onClose, onOpenRating }: Props) {
  const [notes, setNotes] = useState<CommunityNote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      loadQueue();
    }
  }, [isOpen]);

  const loadQueue = async () => {
    try {
      setLoading(true);
      const res = (await apiRequest<any>('/notes/review-queue')) as CommunityNote[];
      setNotes(res);
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  };

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-bloom-bg dark:bg-bloom-darkCard rounded-3xl border border-stone-200/90 dark:border-stone-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200/80 dark:border-stone-800 flex items-center justify-between bg-white/60 dark:bg-stone-900/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-rose-50 text-[#FE6CC5] flex items-center justify-center font-bold text-sm shadow-sm">
              🌸
            </div>
            <div>
              <h2 className="font-serif font-bold text-[#5B103F] dark:text-stone-100 text-base leading-tight">
                Sisterhood Strawpoll Queue
              </h2>
              <p className="text-[11px] text-bloom-muted">
                Peer-review proposed context notes to help them graduate
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content list */}
        <div className="p-5 overflow-y-auto space-y-4">
          {loading ? (
            <BunnyLoader label="Bunny is gathering notes to review…" />
          ) : notes.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-bloom-blush dark:bg-stone-800 flex items-center justify-center text-xl">
                🌸
              </div>
              <h3 className="font-semibold text-stone-800 dark:text-stone-200 text-sm">
                Queue is peaceful and clear!
              </h3>
              <p className="text-xs text-bloom-muted max-w-xs mx-auto">
                All proposed notes have achieved sisterhood consensus or no new notes are pending.
                Thank you for nurturing our community.
              </p>
            </div>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 space-y-3 shadow-sm"
              >
                {/* Original Post Snippet */}
                {note.post && (
                  <div className="p-2.5 rounded-xl bg-bloom-bg dark:bg-stone-800/60 border border-stone-200/60 dark:border-stone-800 text-xs">
                    <div className="flex items-center gap-1 text-[10px] text-bloom-muted font-medium mb-1">
                      <Quote className="w-3 h-3 text-bloom-terracotta" />
                      <span>Post by {note.post.authorDisplayName}:</span>
                    </div>
                    <p className="text-stone-700 dark:text-stone-300 italic line-clamp-2">
                      &ldquo;{note.post.content}&rdquo;
                    </p>
                  </div>
                )}

                {/* Proposed Note Body */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      Proposed Context:
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/60">
                      {NOTE_KIND_LABEL[note.classification] || note.classification.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-stone-800 dark:text-stone-200 leading-relaxed whitespace-pre-line">
                    {note.summary}
                  </p>
                </div>

                {/* Source & Actions */}
                <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <a
                    href={note.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#5B103F] hover:underline text-xs"
                  >
                    <span>View source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenRating(note);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white text-xs font-semibold shadow-sm shadow-rose-200/50 transition-all flex items-center gap-1.5"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>Evaluate Note</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
