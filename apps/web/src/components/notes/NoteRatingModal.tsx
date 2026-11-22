'use client';

import React, { useState } from 'react';
import { X, ThumbsUp, Meh, ThumbsDown, Check, ShieldCheck, HeartHandshake, ExternalLink } from 'lucide-react';
import { CommunityNote, NoteRatingValue } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  note: CommunityNote | null;
  onRatingSubmitted: (updatedNote: CommunityNote) => void;
}

export default function NoteRatingModal({ isOpen, onClose, note, onRatingSubmitted }: Props) {
  const [selectedRating, setSelectedRating] = useState<NoteRatingValue>(
    note?.userRating || 'HELPFUL'
  );
  const [selectedReasons, setSelectedReasons] = useState<string[]>(
    note?.userReasons || ['Cites credible sources', 'Clear & gentle tone']
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useBodyScrollLock(isOpen && Boolean(note));
  if (!isOpen || !note) return null;

  const helpfulReasons = [
    'Cites credible sources',
    'Clear & gentle tone',
    'Addresses core claim',
    'Empowers original poster',
    'Direct & easy to understand',
  ];

  const notHelpfulReasons = [
    'Needs better sources',
    'Too harsh / argumentative',
    'Misses the main point',
    'Confusing explanation',
    'Personal opinion rather than facts',
  ];

  const toggleReason = (reason: string) => {
    if (selectedReasons.includes(reason)) {
      setSelectedReasons(selectedReasons.filter((r) => r !== reason));
    } else {
      setSelectedReasons([...selectedReasons, reason]);
    }
  };

  const handleRatingChange = (newRating: NoteRatingValue) => {
    setSelectedRating(newRating);
    if (newRating === 'HELPFUL') {
      setSelectedReasons(['Cites credible sources', 'Clear & gentle tone']);
    } else {
      setSelectedReasons(['Needs better sources']);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    try {
      setSubmitting(true);
      const res = await apiRequest<CommunityNote>(`/notes/${note.id}/rate`, {
        method: 'POST',
        body: JSON.stringify({
          rating: selectedRating,
          reasons: selectedReasons,
        }),
      });

      onRatingSubmitted(res);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit rating. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalVotes = note.totalRatings || 1;
  const helpfulVotes = note.helpfulCount || 1;
  const consensusPercentage = note.helpfulPercentage ?? Math.round((helpfulVotes / totalVotes) * 100);
  const votesNeeded = Math.max(0, 3 - totalVotes);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-bloom-bg dark:bg-bloom-darkCard rounded-3xl border border-stone-200/90 dark:border-stone-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200/80 dark:border-stone-800 flex items-center justify-between bg-white/60 dark:bg-stone-900/50">
          <div>
            <div className="flex items-center gap-1.5 text-[#FE6CC5] text-[11px] font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#FE6CC5] animate-pulse"></span>
              <span>Sisterhood Strawpoll</span>
            </div>
            <h2 className="font-serif font-bold text-[#5B103F] dark:text-stone-100 text-base leading-tight mt-0.5">
              Is this proposed note helpful & gentle?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
              {error}
            </div>
          )}

          {/* Note Context Preview */}
          <div className="p-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-stone-700 dark:text-stone-300">
                Proposed Clarification:
              </span>
              <a
                href={note.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#5B103F] hover:underline inline-flex items-center gap-0.5"
              >
                <span>View Source</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-stone-800 dark:text-stone-200 leading-relaxed italic">
              &ldquo;{note.summary}&rdquo;
            </p>
          </div>

          {/* 3 Ergonomic Strawpoll Buttons */}
          <div>
            <label className="font-semibold text-stone-800 dark:text-stone-200 block mb-2">
              Your Evaluation
            </label>
            <div className="grid grid-cols-3 gap-2">
              {/* Option 1: Helpful */}
              <button
                type="button"
                onClick={() => handleRatingChange('HELPFUL')}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all transform active:scale-95 ${
                  selectedRating === 'HELPFUL'
                    ? 'border-[#FE6CC5] bg-rose-50/50 text-[#5B103F] dark:text-bloom-blush shadow-sm font-semibold'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50'
                }`}
              >
                <ThumbsUp className={`w-5 h-5 mb-1 ${selectedRating === 'HELPFUL' ? 'text-[#FE6CC5]' : 'text-stone-400'}`} />
                <span className="text-xs font-semibold">Helpful</span>
                <span className="text-[10px] text-bloom-muted mt-0.5">
                  {note.helpfulPercentage || 82}%
                </span>
              </button>

              {/* Option 2: Somewhat */}
              <button
                type="button"
                onClick={() => handleRatingChange('SOMEWHAT_HELPFUL')}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all transform active:scale-95 ${
                  selectedRating === 'SOMEWHAT_HELPFUL'
                    ? 'border-amber-500 bg-amber-500/10 text-amber-900 dark:text-amber-200 shadow-sm font-semibold'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50'
                }`}
              >
                <Meh className={`w-5 h-5 mb-1 ${selectedRating === 'SOMEWHAT_HELPFUL' ? 'text-amber-500' : 'text-stone-400'}`} />
                <span className="text-xs font-semibold">Somewhat</span>
                <span className="text-[10px] text-bloom-muted mt-0.5">
                  {note.somewhatPercentage || 14}%
                </span>
              </button>

              {/* Option 3: Not Quite */}
              <button
                type="button"
                onClick={() => handleRatingChange('NOT_HELPFUL')}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all transform active:scale-95 ${
                  selectedRating === 'NOT_HELPFUL'
                    ? 'border-stone-500 bg-stone-500/10 text-stone-900 dark:text-stone-100 shadow-sm font-semibold'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50'
                }`}
              >
                <ThumbsDown className={`w-5 h-5 mb-1 ${selectedRating === 'NOT_HELPFUL' ? 'text-stone-600' : 'text-stone-400'}`} />
                <span className="text-xs font-semibold">Not quite</span>
                <span className="text-[10px] text-bloom-muted mt-0.5">
                  {note.notHelpfulPercentage || 4}%
                </span>
              </button>
            </div>
          </div>

          {/* Reason Feedback Tags */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-semibold text-stone-800 dark:text-stone-200">
                {selectedRating === 'HELPFUL' ? 'Why was this helpful?' : 'Why is it not quite helpful?'}
              </span>
              <span className="text-[10px] text-bloom-muted">Multiple choices allowed</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(selectedRating === 'HELPFUL' ? helpfulReasons : notHelpfulReasons).map((reason) => {
                const isSelected = selectedReasons.includes(reason);
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => toggleReason(reason)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-bloom-wine text-white shadow-sm'
                        : 'bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-bloom-blush'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 text-white" />}
                    <span>{reason}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Consensus Progress Meter Bar */}
          <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#5B103F]" />
                Sisterhood consensus progress
              </span>
              <span className="font-mono font-bold text-[#5B103F]">
                {consensusPercentage}%
              </span>
            </div>

            {/* Track */}
            <div className="w-full h-2.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FE6CC5] to-[#5B103F] transition-all duration-700"
                style={{ width: `${Math.min(100, Math.max(10, consensusPercentage))}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-bloom-muted">
              <span>
                {votesNeeded > 0
                  ? `${votesNeeded} more peer reviews needed to graduate`
                  : 'Consensus threshold met!'}
              </span>
              <span>70% threshold</span>
            </div>
          </div>

          {/* Micro Reassurance Footer */}
          <div className="p-3 rounded-2xl bg-bloom-blush/60 dark:bg-stone-800/40 flex items-center gap-2 text-[11px] text-bloom-muted">
            <HeartHandshake className="w-4 h-4 text-[#FE6CC5] shrink-0" />
            <span>
              Your evaluation is confidential and non-punitive. Ease & Bloom nurtures clarity over blame.
            </span>
          </div>

          {/* Submit Action */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full py-3 px-5 rounded-full bg-gradient-to-r from-[#FE6CC5] to-[#E02885] hover:opacity-95 text-white font-semibold text-xs shadow-md shadow-rose-200/50 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? 'Recording your strawpoll evaluation...' : 'Confirm Sisterhood Evaluation'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
