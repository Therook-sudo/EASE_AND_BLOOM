'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Post, CommunityNote } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  post: Post | null;
  onNoteProposed: (newNote: CommunityNote) => void;
}

export default function ProposeNoteModal({ isOpen, onClose, post, onNoteProposed }: Props) {
  const [claimType, setClaimType] = useState('Cure or treatment claim');
  const [summary, setSummary] = useState(
    'Magnesium can help with sleep and stress, but it does not cure PCOS or dissolve cysts. Talk to your doctor before taking high doses.'
  );
  const [sourceUrl, setSourceUrl] = useState('nhs.uk/conditions/polycystic-ovary-syndrome');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useBodyScrollLock(isOpen && Boolean(post));
  if (!isOpen || !post) return null;

  const claimOptions = [
    'Cure or treatment claim',
    'Skip medical care',
    'Unsafe dose or product',
    'Other health claim',
  ];

  const quickSources = [
    { label: '+ NHS', url: 'nhs.uk/conditions/polycystic-ovary-syndrome-pcos' },
    { label: '+ Mayo Clinic', url: 'mayoclinic.org/diseases-conditions/pcos' },
    { label: '+ WHO', url: 'who.int/news-room/fact-sheets/detail/polycystic-ovary-syndrome' },
  ];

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
          sourceUrl: sourceUrl.startsWith('http') ? sourceUrl.trim() : `https://${sourceUrl.trim()}`,
          classification: 'MISLEADING_MEDICAL_CLAIM',
        }),
      });

      onNoteProposed(res);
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
          Notes are for health claims that could cause harm, not personal stories or opinions.
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          {/* What needs a note? */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2C2623]">
              What needs a note?
            </label>
            <div className="bg-[#FFF0F7] rounded-xl p-3 border border-[#FCE7F3] text-xs text-[#2C2623] italic leading-relaxed">
              &ldquo;{post.content.length > 90 ? post.content.slice(0, 90) + '...' : post.content}&rdquo;
            </div>
            <p className="text-[11px] text-stone-400">
              Tap the post to pick different words
            </p>
          </div>

          {/* What kind of claim is it? */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2C2623]">
              What kind of claim is it?
            </label>
            <div className="flex flex-wrap gap-1.5">
              {claimOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setClaimType(opt)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    claimType === opt
                      ? 'bg-[#FE6CC5] text-white font-bold shadow-sm'
                      : 'bg-[#FAF5F0] text-stone-700 hover:bg-[#F2ECE6] border border-[#EBE5DF]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Explain it kindly */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#2C2623]">
              Explain it kindly
            </label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value.slice(0, 280))}
              rows={3}
              className="w-full p-3 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] resize-none leading-relaxed"
            />
            <div className="flex items-center justify-between text-[11px] text-stone-400">
              <span className="italic">Tip: calm, kind notes are rated helpful more often.</span>
              <span>{summary.length} / 280</span>
            </div>
          </div>

          {/* Add a source */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2C2623]">
              Add a source
            </label>
            <input
              type="text"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="e.g. nhs.uk/conditions/polycystic-ovary-syndrome"
              className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
            />
            <div className="flex items-center space-x-2 pt-0.5">
              {quickSources.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setSourceUrl(s.url)}
                  className="px-2.5 py-1 bg-[#FAF5F0] hover:bg-[#F2ECE6] text-[#5B103F] text-[11px] font-semibold rounded-full border border-[#EBE5DF] transition-colors"
                >
                  {s.label}
                </button>
              ))}
            </div>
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
