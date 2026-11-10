'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, BookOpen, Sparkles } from 'lucide-react';

/**
 * Desktop right rail (xl+). Uses the space X reserves for trends & info —
 * answers the "feed wastes real estate" feedback by giving that space purpose.
 */
export function AppRightRail() {
  return (
    <aside className="hidden xl:flex flex-col w-80 shrink-0 px-6 py-6 space-y-4">
      <div className="bg-white border border-[#EBE5DF] rounded-3xl p-5 space-y-2">
        <div className="flex items-center space-x-2 text-[#FE6CC5]">
          <Sparkles className="w-5 h-5" />
          <h3 className="font-serif text-sm font-bold text-[#2C2623]">Your gentle space</h3>
        </div>
        <p className="text-[11px] text-stone-500 leading-relaxed">
          Discussion first, noise last. No reels, no streaks — just honest conversations
          between sisters.
        </p>
      </div>

      <div className="bg-white border border-[#EBE5DF] rounded-3xl p-5 space-y-3">
        <div className="flex items-center space-x-2 text-[#5B103F]">
          <ShieldCheck className="w-4 h-4" />
          <h3 className="text-xs font-bold text-[#2C2623]">We keep you safe</h3>
        </div>
        <ul className="text-[11px] text-stone-500 space-y-1.5 leading-relaxed list-disc list-inside">
          <li>Sensitive posts stay blurred until you choose to open them.</li>
          <li>Anonymous mode hides your name, photo and handle from everyone.</li>
          <li>Sneaky links and harmful claims get community context cards.</li>
        </ul>
      </div>

      <div className="bg-[#FFF9F6] border border-[#F5E6DC] rounded-3xl p-5 space-y-2">
        <div className="flex items-center space-x-2 text-stone-600">
          <BookOpen className="w-4 h-4" />
          <h3 className="text-xs font-bold text-[#2C2623]">House rules</h3>
        </div>
        <div className="flex flex-col space-y-1 text-[11px]">
          <Link href="/guidelines" className="text-stone-500 hover:text-[#FE6CC5] transition-colors">
            Community Guidelines
          </Link>
          <Link href="/terms" className="text-stone-500 hover:text-[#FE6CC5] transition-colors">
            Terms of Service
          </Link>
          <Link href="/privacy" className="text-stone-500 hover:text-[#FE6CC5] transition-colors">
            Privacy Policy
          </Link>
        </div>
      </div>

      <p className="text-[10px] text-stone-400 px-2">&copy; 2026 Ease &amp; Bloom.</p>
    </aside>
  );
}
