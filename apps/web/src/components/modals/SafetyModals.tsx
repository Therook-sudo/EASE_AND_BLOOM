'use client';

import React, { useState } from 'react';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';

// ======================= 1. MUTE MODAL =======================
interface MuteModalProps {
  isOpen: boolean;
  onClose: () => void;
  username?: string;
  onMuted?: () => void;
}

export function MuteSisterModal({
  isOpen,
  onClose,
  username = 'mayablooms',
  onMuted,
}: MuteModalProps) {
  if (!isOpen) return null;

  const handleMute = () => {
    onMuted?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-[#EBE5DF] space-y-4 animate-in slide-in-from-bottom duration-200">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto sm:hidden" />

        <h3 className="font-serif text-lg font-bold text-[#2C2623]">
          Mute @{username}?
        </h3>

        <p className="text-xs text-stone-600 leading-relaxed">
          Her posts will be hidden from your feed. You can still visit her profile and message her.
        </p>

        <p className="text-[11px] text-stone-400">
          She won&apos;t be notified. You can unmute her anytime.
        </p>

        <div className="pt-2 space-y-2">
          <button
            type="button"
            onClick={handleMute}
            className="w-full py-3.5 bg-[#FE6CC5] hover:bg-[#E02885] text-white text-xs font-bold rounded-full shadow-md transition-all"
          >
            Mute @{username}
          </button>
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

// ======================= 2. BLOCK MODAL =======================
interface BlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUserId?: string;
  targetDisplayName?: string;
  onBlocked?: () => void;
}

export function BlockSisterModal({
  isOpen,
  onClose,
  targetDisplayName = 'mayablooms',
  onBlocked,
}: BlockModalProps) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleBlock = async () => {
    setLoading(true);
    try {
      onBlocked?.();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-[#EBE5DF] space-y-4 animate-in slide-in-from-bottom duration-200">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto sm:hidden" />

        <h3 className="font-serif text-lg font-bold text-[#2C2623]">
          Block @{targetDisplayName}?
        </h3>

        <p className="text-xs text-stone-600 leading-relaxed">
          She won&apos;t be able to see your posts or message you. Her posts will also be hidden from your feed.
        </p>

        <div className="space-y-1.5 pt-1">
          <label className="block text-xs font-bold text-[#2C2623]">
            Why are you blocking her? (optional)
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Share your reason..."
            rows={3}
            className="w-full p-3 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] resize-none"
          />
          <p className="text-[11px] text-stone-400">
            Your reason stays private and won&apos;t be shared with her.
          </p>
        </div>

        <p className="text-[11px] text-stone-400">
          She won&apos;t be notified. You can unblock her anytime.
        </p>

        <div className="pt-2 space-y-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleBlock}
            className="w-full py-3.5 bg-[#D12B58] hover:bg-[#b01e44] text-white text-xs font-bold rounded-full shadow-md transition-all disabled:opacity-50"
          >
            Block @{targetDisplayName}
          </button>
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

// ======================= 3. REPORT MODAL =======================
interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId?: string;
  authorDisplayName?: string;
}

export function ReportContentModal({
  isOpen,
  onClose,
  authorDisplayName = 'mayablooms',
}: ReportModalProps) {
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) return;

    setLoading(true);
    try {
      toast('Thank you for your report. Our safety guardians are reviewing this.', 'success');
      setDetails('');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-[#EBE5DF] space-y-4 animate-in slide-in-from-bottom duration-200">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto sm:hidden" />

        <h3 className="font-serif text-lg font-bold text-[#2C2623]">
          Report @{authorDisplayName}?
        </h3>

        <p className="text-xs text-stone-600 leading-relaxed">
          Tell us what&apos;s wrong. Our team will review your report to help keep this community safe.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2C2623]">
              Reason for reporting (required)
            </label>
            <textarea
              required
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Tell us what happened..."
              rows={4}
              className="w-full p-3 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] resize-none"
            />
            <p className="text-[11px] text-stone-400">
              Include details that will help our team review your report.
            </p>
          </div>

          <p className="text-[11px] text-stone-400">
            Reporting won&apos;t block her. Your report is confidential.
          </p>

          <div className="pt-2 space-y-2">
            <button
              type="submit"
              disabled={loading || !details.trim()}
              className="w-full py-3.5 bg-[#D12B58] hover:bg-[#b01e44] text-white text-xs font-bold rounded-full shadow-md transition-all disabled:opacity-50"
            >
              Submit report
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-[#FAF5F0] hover:bg-[#EFE8E1] text-stone-700 text-xs font-bold rounded-full transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
