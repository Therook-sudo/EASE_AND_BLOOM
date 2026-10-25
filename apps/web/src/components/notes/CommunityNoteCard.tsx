'use client';

import React, { useState } from 'react';
import { Info, ExternalLink } from 'lucide-react';
import { CommunityNote } from '../../lib/types';

interface Props {
  note: CommunityNote;
  quotedClaim?: string;
  onOpenRating?: (note: CommunityNote) => void;
  isInReview?: boolean;
}

export default function CommunityNoteCard({ note, quotedClaim, onOpenRating, isInReview }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [ratedState, setRatedState] = useState<'yes' | 'somewhat' | 'not_quite' | null>(null);

  // Extract friendly domain names
  const getDomain = (url: string) => {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./, '');
      if (host.includes('mayoclinic.org')) return 'Mayo Clinic';
      if (host.includes('nhs.uk')) return 'NHS';
      if (host.includes('who.int')) return 'WHO';
      if (host.includes('ncbi.nlm.nih.gov') || host.includes('pubmed')) return 'PubMed';
      return host;
    } catch {
      return 'Verified Clinical Source';
    }
  };

  const domain = getDomain(note.sourceUrl);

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
      </div>

      {/* Quoted Claim if provided */}
      {quotedClaim && (
        <div className="bg-white/80 rounded-xl p-2.5 border border-[#F0DCD0] italic text-stone-700 text-[11px]">
          &ldquo;{quotedClaim}&rdquo;
        </div>
      )}

      {/* Summary */}
      <p className="text-stone-800 leading-relaxed">
        {note.summary}
      </p>

      {/* Expanded body text if available */}
      {expanded && (
        <div className="pt-1.5 space-y-2 text-stone-700 leading-relaxed border-t border-[#F0DCD0]">
          <p>
            Some studies show magnesium may help with insulin sensitivity, but there is no evidence that it removes ovarian cysts or cures PCOS. PCOS care is different for everyone, so it is best planned with a doctor.
          </p>
          <div className="space-y-1">
            <p className="font-semibold text-stone-900 text-[11px]">Sources:</p>
            <div className="space-y-0.5">
              <a
                href="https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/"
                target="_blank"
                rel="noreferrer"
                className="text-[#5B103F] underline hover:text-[#FE6CC5] block"
              >
                NHS: Polycystic ovary syndrome
              </a>
              <a
                href="https://www.mayoclinic.org/diseases-conditions/pcos/diagnosis-treatment/drc-20353443"
                target="_blank"
                rel="noreferrer"
                className="text-[#5B103F] underline hover:text-[#FE6CC5] block"
              >
                Mayo Clinic: PCOS diagnosis and treatment
              </a>
            </div>
          </div>
          <p className="text-[10px] text-stone-400 pt-1">
            Written and rated by members. Not medical advice.
          </p>
        </div>
      )}

      {/* Sources line (collapsed) */}
      {!expanded && (
        <p className="text-stone-600 text-[11px]">
          <span className="font-semibold text-stone-700">Sources: </span>
          <a
            href={note.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[#5B103F] underline hover:text-[#FE6CC5]"
          >
            {domain}
          </a>
          {' · '}
          <a
            href="https://www.mayoclinic.org"
            target="_blank"
            rel="noreferrer"
            className="text-[#5B103F] underline hover:text-[#FE6CC5]"
          >
            Mayo Clinic
          </a>
        </p>
      )}

      {/* In-Review Voting Section */}
      {isInReview ? (
        <div className="pt-2 border-t border-[#F0DCD0] space-y-2">
          <p className="text-[11px] text-stone-500">
            Only members who help review notes can see this. Is this note helpful and kind?
          </p>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setRatedState('yes')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                ratedState === 'yes'
                  ? 'bg-[#5B103F] text-white border-[#5B103F]'
                  : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200'
              }`}
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setRatedState('somewhat')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                ratedState === 'somewhat'
                  ? 'bg-[#5B103F] text-white border-[#5B103F]'
                  : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200'
              }`}
            >
              Somewhat
            </button>
            <button
              type="button"
              onClick={() => setRatedState('not_quite')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                ratedState === 'not_quite'
                  ? 'bg-[#5B103F] text-white border-[#5B103F]'
                  : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200'
              }`}
            >
              Not quite
            </button>
          </div>
        </div>
      ) : (
        /* Standard Approved Footer */
        <div className="flex items-center justify-between pt-1 border-t border-[#F0DCD0] text-[11px]">
          <span className="text-stone-500">Rated helpful by members</span>
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="text-[#FE6CC5] font-semibold hover:text-[#E02885] transition-colors"
          >
            {expanded ? 'Show less' : 'Read more'}
          </button>
        </div>
      )}
    </div>
  );
}
