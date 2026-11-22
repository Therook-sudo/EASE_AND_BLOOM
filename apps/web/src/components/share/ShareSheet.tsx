'use client';

import React, { useState } from 'react';
import { MessageCircle, Mail, Link as LinkIcon } from 'lucide-react';
import { toast } from '../ui/Toast';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

interface ShareTarget {
  url: string;
  /** Short message that goes with the link */
  text: string;
  /** Title for the phone's share sheet and email subject */
  title: string;
}

/**
 * Share: opens the phone's own share sheet (WhatsApp, Messages…).
 * Where there isn't one (computers), it opens our menu: WhatsApp, X, Email, and a separate Copy link.
 */
export function useShare() {
  const [target, setTarget] = useState<ShareTarget | null>(null);

  const share = async (t: ShareTarget) => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: t.title, text: t.text, url: t.url });
      } catch {
        // Closing the share sheet is not an error
      }
      return;
    }
    setTarget(t);
  };

  const sheet = target ? <ShareSheet target={target} onClose={() => setTarget(null)} /> : null;
  return { share, sheet };
}

function ShareSheet({ target, onClose }: { target: ShareTarget; onClose: () => void }) {
  // Only rendered while open, so it always freezes the page behind it
  useBodyScrollLock(true);
  const open =(where: 'whatsapp' | 'x' | 'email') => {
    const { url, text, title } = target;
    const links = {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
      x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      email: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\n\n${url}`)}`,
    };
    window.open(links[where], where === 'email' ? '_self' : '_blank', 'noopener');
    onClose();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(target.url);
      toast('Link copied', 'success');
    } catch {
      toast(`Copy this link: ${target.url}`, 'info');
    }
    onClose();
  };

  const row = 'w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors';
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-[#EBE5DF] space-y-1 animate-in slide-in-from-bottom duration-200 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-3 sm:hidden" />
        <p className="text-sm font-bold text-[#2C2623] text-center pb-2">Share</p>
        <button type="button" onClick={() => open('whatsapp')} className={row}>
          <span className="w-9 h-9 rounded-full flex items-center justify-center bg-emerald-50 text-emerald-600 shrink-0">
            <MessageCircle className="w-4 h-4" />
          </span>
          <span className="text-xs font-bold text-[#2C2623]">WhatsApp</span>
        </button>
        <button type="button" onClick={() => open('x')} className={row}>
          <span className="w-9 h-9 rounded-full flex items-center justify-center bg-stone-100 text-[#2C2623] shrink-0 text-sm font-bold">𝕏</span>
          <span className="text-xs font-bold text-[#2C2623]">X (Twitter)</span>
        </button>
        <button type="button" onClick={() => open('email')} className={row}>
          <span className="w-9 h-9 rounded-full flex items-center justify-center bg-[#FFF0F7] text-[#E0399B] shrink-0">
            <Mail className="w-4 h-4" />
          </span>
          <span className="text-xs font-bold text-[#2C2623]">Email</span>
        </button>
        <button type="button" onClick={copy} className={row}>
          <span className="w-9 h-9 rounded-full flex items-center justify-center bg-stone-100 text-stone-600 shrink-0">
            <LinkIcon className="w-4 h-4" />
          </span>
          <span className="text-xs font-bold text-[#2C2623]">Copy link</span>
        </button>
        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 bg-[#FAF5F0] hover:bg-[#EFE8E1] text-stone-700 text-xs font-bold rounded-full transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
