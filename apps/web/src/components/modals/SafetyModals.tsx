'use client';

import React, { useState } from 'react';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import { toast } from '../ui/Toast';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

/** Shared bottom sheet */
function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-[#EBE5DF] space-y-4 animate-in slide-in-from-bottom duration-200 max-h-[90vh] overflow-y-auto text-left"
      >
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto sm:hidden" />
        {children}
      </div>
    </div>
  );
}

const CancelButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full py-3 bg-[#FAF5F0] hover:bg-[#EFE8E1] text-stone-700 text-xs font-bold rounded-full transition-colors"
  >
    Cancel
  </button>
);

/** Signed-out visitors are asked to sign in first */
function useSignedIn(onClose: () => void) {
  const { isAuthenticated, openAuthModal } = useAuthStore();
  return () => {
    if (isAuthenticated) return true;
    onClose();
    openAuthModal('login');
    return false;
  };
}

// ======================= 1. MUTE =======================
interface MuteModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUserId?: string;
  username?: string;
  onMuted?: () => void;
}

/** Mute: her posts disappear from your feed. She isn't told and can still see yours. */
export function MuteSisterModal({ isOpen, onClose, targetUserId, username = 'her', onMuted }: MuteModalProps) {
  const [loading, setLoading] = useState(false);
  const ensureSignedIn = useSignedIn(onClose);
  useBodyScrollLock(isOpen);
  if (!isOpen) return null;

  const handleMute = async () => {
    if (!ensureSignedIn() || !targetUserId) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>(`/safety/mute/${targetUserId}`, { method: 'POST' });
      toast(res.message, 'success');
      onMuted?.();
      onClose();
    } catch (err: any) {
      toast(err.message || 'Could not mute right now.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet onClose={onClose}>
      <h3 className="font-serif text-lg font-bold text-[#2C2623]">Mute @{username}?</h3>
      <p className="text-xs text-stone-600 leading-relaxed">
        Her posts and replies will be hidden from you. She can still see your posts and message you.
      </p>
      <p className="text-[11px] text-stone-400">She won&apos;t be told. You can unmute her anytime in Settings.</p>
      <div className="pt-2 space-y-2">
        <button
          type="button"
          disabled={loading}
          onClick={handleMute}
          className="w-full py-3.5 bg-[#FE6CC5] hover:bg-[#E02885] text-white text-xs font-bold rounded-full shadow-md transition-all disabled:opacity-50"
        >
          {loading ? 'Muting…' : `Mute @${username}`}
        </button>
        <CancelButton onClick={onClose} />
      </div>
    </Sheet>
  );
}

// ======================= 2. BLOCK =======================
interface BlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUserId?: string;
  targetDisplayName?: string;
  onBlocked?: () => void;
}

/** Block: neither of you can see the other's posts, follow or message. She isn't told. */
export function BlockSisterModal({ isOpen, onClose, targetUserId, targetDisplayName = 'her', onBlocked }: BlockModalProps) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const ensureSignedIn = useSignedIn(onClose);
  useBodyScrollLock(isOpen);
  if (!isOpen) return null;

  const handleBlock = async () => {
    if (!ensureSignedIn() || !targetUserId) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>(`/safety/block/${targetUserId}`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      toast(res.message, 'success');
      setReason('');
      onBlocked?.();
      onClose();
    } catch (err: any) {
      toast(err.message || 'Could not block right now.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet onClose={onClose}>
      <h3 className="font-serif text-lg font-bold text-[#2C2623]">Block {targetDisplayName}?</h3>
      <p className="text-xs text-stone-600 leading-relaxed">
        You won&apos;t see each other&apos;s posts or replies, and neither of you can follow or message the other. If you
        follow each other, that ends too.
      </p>
      <div className="space-y-1.5 pt-1">
        <label className="block text-xs font-bold text-[#2C2623]">Why are you blocking her? (optional)</label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          placeholder="Only our team can see this"
          rows={2}
          className="w-full p-3 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] resize-none"
        />
      </div>
      <p className="text-[11px] text-stone-400">
        She won&apos;t be told. You can unblock her anytime in Settings. If she&apos;s breaking the rules, please report
        her too.
      </p>
      <div className="pt-2 space-y-2">
        <button
          type="button"
          disabled={loading}
          onClick={handleBlock}
          className="w-full py-3.5 bg-[#D12B58] hover:bg-[#b01e44] text-white text-xs font-bold rounded-full shadow-md transition-all disabled:opacity-50"
        >
          {loading ? 'Blocking…' : `Block ${targetDisplayName}`}
        </button>
        <CancelButton onClick={onClose} />
      </div>
    </Sheet>
  );
}

// ======================= 3. REPORT =======================
const REASONS: { id: string; label: string; hint: string }[] = [
  { id: 'scam', label: 'Scam or spam', hint: 'Fake offers, dodgy links, asking for money or details' },
  { id: 'harassment', label: 'Harassment or bullying', hint: 'Attacking, threatening or targeting someone' },
  { id: 'hate', label: 'Hate', hint: 'About someone’s body, background, religion, sexuality or gender' },
  { id: 'health_misinfo', label: 'Harmful health claims', hint: 'False or dangerous health advice' },
  { id: 'sexual', label: 'Sexual content', hint: '' },
  { id: 'self_harm', label: 'Someone may be at risk', hint: 'Self-harm, suicide or an eating disorder' },
  { id: 'other', label: 'Something else', hint: '' },
];

const WHAT: Record<string, string> = {
  post: 'post',
  comment: 'reply',
  user: 'account',
  message: 'message',
};

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** What's being reported (defaults to a post) */
  targetType?: 'post' | 'comment' | 'user' | 'message';
  targetId?: string;
  /** Old name for targetId when reporting a post */
  postId?: string;
  authorDisplayName?: string;
}

/** Report: goes to the moderators. The person reported is never told who reported them. */
export function ReportContentModal({
  isOpen,
  onClose,
  targetType = 'post',
  targetId,
  postId,
  authorDisplayName,
}: ReportModalProps) {
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const ensureSignedIn = useSignedIn(onClose);
  useBodyScrollLock(isOpen);
  if (!isOpen) return null;

  const id = targetId || postId;
  const what = WHAT[targetType] || 'post';

  const close = () => {
    setReason(null);
    setDetails('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason || !id || !ensureSignedIn()) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId: id, reason, details: details.trim() || undefined }),
      });
      toast(res.message, 'success');
      close();
    } catch (err: any) {
      toast(err.message || 'Could not send your report.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet onClose={close}>
      <h3 className="font-serif text-lg font-bold text-[#2C2623]">
        Report this {what}
        {authorDisplayName && targetType !== 'user' ? ` from ${authorDisplayName}` : ''}
        {targetType === 'user' && authorDisplayName ? `: ${authorDisplayName}` : ''}
      </h3>
      <p className="text-xs text-stone-600 leading-relaxed">What&apos;s wrong? A real person on our team will look at it.</p>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1.5" role="radiogroup" aria-label="Reason">
          {REASONS.map((r) => {
            const selected = reason === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setReason(r.id)}
                className={`w-full p-3 rounded-2xl border text-left transition-colors flex items-start gap-2.5 ${
                  selected ? 'border-[#D12B58] bg-rose-50' : 'border-[#EBE5DF] bg-white hover:bg-[#FAF7F5]'
                }`}
              >
                <span
                  className={`w-4 h-4 mt-0.5 rounded-full border-2 shrink-0 ${
                    selected ? 'border-[#D12B58] bg-[#D12B58] shadow-[inset_0_0_0_2px_white]' : 'border-stone-300'
                  }`}
                />
                <span>
                  <span className="block text-xs font-bold text-[#2C2623]">{r.label}</span>
                  {r.hint && <span className="block text-[11px] text-stone-500">{r.hint}</span>}
                </span>
              </button>
            );
          })}
        </div>

        {reason === 'self_harm' && (
          <p className="p-3 rounded-2xl bg-[#FFF0F7] text-[11px] text-[#5B103F] leading-relaxed">
            Thank you for looking out for her. Our team will reach out gently. If someone is in immediate danger, call{' '}
            <a href="tel:112" className="font-bold underline">112</a>.
          </p>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#2C2623]">Anything else we should know? (optional)</label>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={1000}
            placeholder="Tell us what happened…"
            rows={3}
            className="w-full p-3 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] resize-none"
          />
        </div>

        <p className="text-[11px] text-stone-400">
          Your report is private: she won&apos;t know who reported her. Reporting doesn&apos;t block her; you can do that
          separately.
        </p>

        <div className="pt-1 space-y-2">
          <button
            type="submit"
            disabled={loading || !reason}
            className="w-full py-3.5 bg-[#D12B58] hover:bg-[#b01e44] text-white text-xs font-bold rounded-full shadow-md transition-all disabled:opacity-50"
          >
            {loading ? 'Sending…' : 'Send report'}
          </button>
          <CancelButton onClick={close} />
        </div>
      </form>
    </Sheet>
  );
}
