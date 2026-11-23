'use client';

import React, { useState } from 'react';
import { Post, CommunityNote } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { NOTE_KINDS, NoteKind } from './noteKinds';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  post: Post | null;
  onNoteProposed: (newNote: CommunityNote) => void;
}

/**
 * Add a Community Note to a post. Like notes on X, they work for any topic:
 * health, news, rumours, products, recipes, money tips and so on.
 */
export default function ProposeNoteModal({ isOpen, onClose, post, onNoteProposed }: Props) {
  const [kind, setKind] = useState<NoteKind>('MISSING_CONTEXT');
  const [summary, setSummary] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useBodyScrollLock(isOpen && Boolean(post));
  if (!isOpen || !post) return null;

  const authorFirstName = post.isAnonymous
    ? 'The author'
    : post.author.displayName.split(' ')[0] || 'The author';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() || !sourceUrl.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await apiRequest<CommunityNote>('/notes/propose', {
        method: 'POST',
        body: JSON.stringify({
          postId: post.id,
          summary: summary.trim(),
          sourceUrl: /^https?:\/\//i.test(sourceUrl.trim()) ? sourceUrl.trim() : `https://${sourceUrl.trim()}`,
          classification: kind,
        }),
      });

      onNoteProposed(res);
      setSummary('');
      setSourceUrl('');
      setKind('MISSING_CONTEXT');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit note. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-sm sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-[#EBE5DF] flex flex-col my-auto max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom duration-200">
        {/* Handle */}
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-2 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#F0ECE7]">
          <div className="w-12"></div>
          <h2 className="text-sm font-bold text-[#2C2623]">Add a note</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-stone-500 hover:text-stone-800 transition-colors w-12 text-right"
          >
            Cancel
          </button>
        </div>

        {error && (
          <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
            {error}
          </div>
        )}

        <p className="text-xs text-stone-600 mt-3 leading-relaxed">
          Notes add helpful context to a post on any topic: health, news, rumours, products, money tips and more. They
          aren&apos;t for opinions, disagreements or personal stories.
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          {/* The post */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2C2623]">The post</label>
            <div className="bg-[#FFF0F7] rounded-xl p-3 border border-[#FCE7F3] text-xs text-[#2C2623] italic leading-relaxed">
              &ldquo;{post.content.length > 90 ? post.content.slice(0, 90) + '...' : post.content}&rdquo;
            </div>
          </div>

          {/* What kind of note */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2C2623]">What kind of note is it?</label>
            <div className="space-y-1.5">
              {NOTE_KINDS.map((k) => (
                <button
                  key={k.value}
                  type="button"
                  onClick={() => setKind(k.value)}
                  className={`w-full text-left px-3 py-2 rounded-xl border transition-all ${
                    kind === k.value
                      ? 'bg-[#FFF0F7] border-[#FE6CC5]'
                      : 'bg-white border-[#EBE5DF] hover:bg-[#FAF5F0]'
                  }`}
                >
                  <span className={`block text-xs ${kind === k.value ? 'font-bold text-[#5B103F]' : 'font-semibold text-[#2C2623]'}`}>
                    {k.label}
                  </span>
                  <span className="block text-[11px] text-stone-500">{k.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Explain it kindly */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#2C2623]">Explain it kindly</label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value.slice(0, 280))}
              rows={3}
              placeholder="e.g. This video is from 2019, not this week. The event it shows has already ended."
              className="w-full p-3 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] resize-none leading-relaxed"
            />
            <div className="flex items-center justify-between text-[11px] text-stone-400">
              <span className="italic">Tip: calm, kind notes are rated helpful more often.</span>
              <span>{summary.length} / 280</span>
            </div>
          </div>

          {/* Add a source */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2C2623]">Add a link that backs it up</label>
            <input
              type="text"
              inputMode="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="e.g. a news article, official website or trusted guide"
              className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
            />
            <p className="text-[11px] text-stone-400">Notes with a trustworthy source are much more likely to be shown.</p>
          </div>

          {/* Send Note Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || !summary.trim() || !sourceUrl.trim()}
              className="w-full py-3.5 px-4 bg-[#FE6CC5] hover:bg-[#E02885] active:scale-[0.99] text-white font-bold rounded-full text-xs sm:text-sm shadow-md transition-all flex items-center justify-center disabled:opacity-50"
            >
              <span>{submitting ? 'Sending note...' : 'Send note'}</span>
            </button>
          </div>

          {/* Footer Private Note */}
          <p className="text-[11px] text-stone-400 text-center leading-relaxed">
            {authorFirstName} will see your note privately first. Your name is never shown on notes.
          </p>
        </form>
      </div>
    </div>
  );
}
