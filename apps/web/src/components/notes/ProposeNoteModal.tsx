'use client';

import React, { useState } from 'react';
import { X, Quote, Link2, Sparkles, Check, HeartHandshake, ShieldAlert } from 'lucide-react';
import { Post, NoteClassification, CommunityNote } from '../../lib/types';
import { apiRequest } from '../../lib/api';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  post: Post | null;
  onNoteProposed: (newNote: CommunityNote) => void;
}

export default function ProposeNoteModal({ isOpen, onClose, post, onNoteProposed }: Props) {
  const [classification, setClassification] = useState<NoteClassification>('MISLEADING_MEDICAL_CLAIM');
  const [summary, setSummary] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !post) return null;

  const quickCiteOptions = [
    { label: '+ Mayo Clinic', url: 'https://www.mayoclinic.org' },
    { label: '+ PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov' },
    { label: '+ NHS UK', url: 'https://www.nhs.uk' },
    { label: '+ WHO', url: 'https://www.who.int' },
  ];

  const classifications = [
    {
      id: 'MISLEADING_MEDICAL_CLAIM' as NoteClassification,
      label: 'Unverified health claim',
      desc: 'Promises a cure or drastic outcome without clinical proof',
    },
    {
      id: 'MISSING_CONTEXT' as NoteClassification,
      label: 'Missing context',
      desc: 'Omits vital dosage, contraindications, or safety nuances',
    },
    {
      id: 'HELPFUL_CLARIFICATION' as NoteClassification,
      label: 'Helpful clarification',
      desc: 'Adds supportive, evidence-based perspective',
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!summary.trim()) {
      setError('Please provide a gentle, informative explanation.');
      return;
    }

    if (!sourceUrl.trim()) {
      setError('Please attach a reputable medical or scientific source URL.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiRequest<CommunityNote>('/notes/propose', {
        method: 'POST',
        body: JSON.stringify({
          postId: post.id,
          summary: summary.trim(),
          sourceUrl: sourceUrl.trim(),
          classification,
        }),
      });

      onNoteProposed(res);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit proposed note. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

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
                Add Community Context
              </h2>
              <p className="text-[11px] text-bloom-muted">
                X-Style Crowdsourced Fact-Checking for Sisters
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

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Quoted Claim Card */}
          <div>
            <label className="font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-1.5 mb-1.5">
              <Quote className="w-3.5 h-3.5 text-bloom-terracotta" />
              Which claim needs context?
            </label>
            <div className="p-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
              <p className="text-stone-700 dark:text-stone-300 italic line-clamp-3">
                &ldquo;{post.content}&rdquo;
              </p>
              <div className="mt-1 text-[10px] text-bloom-muted">
                Post by {post.author.displayName}
              </div>
            </div>
          </div>

          {/* Classification Selector */}
          <div>
            <span className="font-semibold text-stone-800 dark:text-stone-200 block mb-1.5">
              Select classification
            </span>
            <div className="flex flex-wrap gap-1.5">
              {classifications.map((c) => {
                const isSelected = classification === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setClassification(c.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-bloom-wine text-white shadow-sm'
                        : 'bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-bloom-blush'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 text-white" />}
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note Textarea with Coaching */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="noteSummary" className="font-semibold text-stone-800 dark:text-stone-200">
                Explain it calmly, sister
              </label>
              <span className={`text-[10px] ${summary.length > 500 ? 'text-rose-500 font-bold' : 'text-bloom-muted'}`}>
                {summary.length} / 500
              </span>
            </div>

            {/* Friendly Helper Tip */}
            <div className="p-2.5 rounded-xl bg-bloom-blush/60 dark:bg-stone-800/60 border border-stone-200/60 dark:border-stone-800 flex items-start gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-bloom-terracotta shrink-0 mt-0.5" />
              <p className="text-[11px] text-stone-700 dark:text-stone-300">
                <strong className="text-bloom-terracotta font-semibold">Be gentle:</strong> An empathetic,
                informative tone is rated helpful 3x more often by sisters.
              </p>
            </div>

            <textarea
              id="noteSummary"
              rows={4}
              maxLength={500}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Share grounded medical context with kindness (e.g. Magnesium may support sleep, but clinical evidence confirms it does not cure cysts)..."
              className="w-full p-3 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs focus:outline-none focus:border-bloom-terracotta transition-colors resize-none"
            />
          </div>

          {/* Source Attachment */}
          <div>
            <label htmlFor="sourceUrl" className="font-semibold text-stone-800 dark:text-stone-200 block mb-1">
              Attach reputable source URL
            </label>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700">
              <Link2 className="w-4 h-4 text-bloom-muted shrink-0" />
              <input
                id="sourceUrl"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://www.mayoclinic.org/... or PubMed / NHS link"
                className="w-full bg-transparent text-xs text-stone-800 dark:text-stone-200 focus:outline-none"
              />
              {sourceUrl && (
                <button
                  type="button"
                  onClick={() => setSourceUrl('')}
                  className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Cite Pills */}
            <div className="flex items-center gap-1.5 flex-wrap pt-2">
              <span className="text-[10px] text-bloom-muted mr-0.5">Quick cite:</span>
              {quickCiteOptions.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSourceUrl(opt.url)}
                  className="px-2.5 py-1 rounded-full bg-bloom-blush dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-[10px] font-medium transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reassurance Footer */}
          <div className="p-3 rounded-2xl bg-stone-100/70 dark:bg-stone-800/40 flex items-center gap-2 text-[11px] text-bloom-muted">
            <HeartHandshake className="w-4 h-4 text-[#FE6CC5] shrink-0" />
            <span>
              Your proposal enters a private community strawpoll where fellow sisters evaluate its clarity
              before it graduates publicly.
            </span>
          </div>

          {/* Submit Action */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 rounded-full bg-gradient-to-r from-[#FE6CC5] to-[#E02885] hover:opacity-95 text-white font-semibold text-xs shadow-md shadow-rose-200/50 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? 'Submitting for Sisterhood Rating...' : 'Submit for Sisterhood Rating 🌸'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
