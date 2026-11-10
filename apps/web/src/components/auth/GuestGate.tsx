'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';

/** Shown to signed-out visitors where the preview ends: sign up to see more. */
export function GuestGate({
  title = 'Sign up to see more',
  body = 'Join Ease & Bloom to read every post, see who’s talking, reply and join communities. It’s free.',
  className = '',
  fade = true,
}: {
  title?: string;
  body?: string;
  className?: string;
  /** Fade the content above into the card (off when there's nothing above) */
  fade?: boolean;
}) {
  const { isAuthenticated, isReady, openAuthModal } = useAuthStore();
  if (!isReady || isAuthenticated) return null;
  return (
    <div className={`relative ${className}`}>
      {/* Faded hint that there's more below */}
      {fade && <div className="h-16 -mt-16 bg-gradient-to-b from-transparent to-[#FAF7F5] pointer-events-none" aria-hidden="true" />}
      <div className="p-6 rounded-3xl bg-white border border-[#EBE5DF] shadow-sm text-center space-y-3">
        <div className="w-11 h-11 rounded-full bg-[#FFF0F7] text-[#FE6CC5] flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <h3 className="text-base font-bold text-[#2C2623]">{title}</h3>
        <p className="text-xs text-stone-500 leading-relaxed max-w-xs mx-auto">{body}</p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="px-6 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
          >
            Sign up
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-6 py-2.5 rounded-full border border-[#EBE5DF] bg-white text-[#2C2623] text-sm font-bold hover:bg-[#FAF7F5] transition-colors"
          >
            Log in
          </button>
        </div>
      </div>
    </div>
  );
}
