'use client';

import React, { useState } from 'react';
import { X, ShieldAlert, UserX, UserCheck, AlertTriangle, Check, Loader2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';

// ======================= 1. REPORT CONTENT MODAL =======================
interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId?: string;
  authorDisplayName?: string;
}

export function ReportContentModal({
  isOpen,
  onClose,
  postId,
  authorDisplayName,
}: ReportModalProps) {
  const [category, setCategory] = useState<string>('HARASSMENT');
  const [details, setDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await apiRequest('/moderation/scan-test', {
        method: 'POST',
        body: JSON.stringify({
          content: details || 'Flagged by community sister',
          postId,
          category,
        }),
      });
      setSubmitted(true);
      setTimeout(() => {
        setSubmitted(false);
        onClose();
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to submit report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const categories = [
    { id: 'HARASSMENT', label: 'Cruelty or targeted harassment', emoji: '⚠️' },
    { id: 'MISINFORMATION', label: 'Dangerous or unverified health advice', emoji: '🩺' },
    { id: 'CRISIS', label: 'Concern for this sister’s safety (Self-harm/Crisis)', emoji: '💛' },
    { id: 'PREDATORY', label: 'Unsolicited promotion or predatory DM', emoji: '🚫' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-[#EBE5DF]">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-100"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-2.5 mb-4">
          <div className="w-9 h-9 rounded-full bg-rose-50 flex items-center justify-center text-rose-600">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif text-base font-bold text-[#5B103F]">
              Report Content or Sister
            </h3>
            <p className="text-xs text-stone-400">
              Confidential report reviewed by our safety team.
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
            <h4 className="font-serif text-sm font-semibold text-[#2C2623]">
              Thank you for keeping our sanctuary safe
            </h4>
            <p className="text-xs text-stone-500">
              Our safety guardians have received your report and are reviewing it with care.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-700">
                Why are you reporting this?
              </label>
              <div className="space-y-1.5">
                {categories.map((c) => (
                  <label
                    key={c.id}
                    onClick={() => setCategory(c.id)}
                    className={`flex items-center space-x-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                      category === c.id
                        ? 'border-[#FE6CC5] bg-rose-50/50'
                        : 'border-[#EBE5DF] bg-stone-50/60 hover:bg-stone-100/60'
                    }`}
                  >
                    <span>{c.emoji}</span>
                    <span className="text-xs font-medium text-[#2C2623]">{c.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Additional context (optional)
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Help our moderation guardians understand what happened…"
                rows={2}
                className="w-full text-xs p-3 rounded-2xl bg-stone-50 border border-[#EBE5DF] focus:outline-none focus:ring-2 focus:ring-[#FE6CC5]/40 text-[#2C2623] resize-none"
              />
            </div>

            <div className="flex space-x-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-full border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 rounded-full bg-[#5B103F] hover:bg-[#480c32] text-white text-xs font-semibold transition-all disabled:opacity-50 flex items-center justify-center space-x-1.5"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>Submit Report</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ======================= 2. BLOCK SISTER MODAL =======================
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
  targetUserId,
  targetDisplayName,
  onBlocked,
}: BlockModalProps) {
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleBlock = async () => {
    setLoading(true);
    try {
      if (onBlocked) onBlocked();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-[#EBE5DF] text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-rose-50 text-rose-700 flex items-center justify-center">
          <UserX className="w-6 h-6" />
        </div>

        <div>
          <h3 className="font-serif text-base font-bold text-[#5B103F]">
            Block {targetDisplayName || 'this sister'}?
          </h3>
          <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
            She will not be able to follow you, view your profile, or send you direct messages. Her discussions will also be hidden from your feed.
          </p>
        </div>

        <div className="flex space-x-2 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-full border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-100 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleBlock}
            disabled={loading}
            className="flex-1 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-all shadow-sm"
          >
            {loading ? 'Blocking…' : 'Block Sister'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ======================= 3. MUTUAL SISTER CONFIRMATION =======================
interface MutualModalProps {
  isOpen: boolean;
  onClose: () => void;
  sisterDisplayName?: string;
  onOpenChat?: () => void;
}

export function MutualSisterModal({
  isOpen,
  onClose,
  sisterDisplayName,
  onOpenChat,
}: MutualModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-[#EBE5DF] text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
          <UserCheck className="w-6 h-6" />
        </div>

        <div>
          <h3 className="font-serif text-base font-bold text-[#5B103F]">
            Mutual Connection Connected!
          </h3>
          <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
            You and {sisterDisplayName || 'this sister'} follow each other! Direct messaging is now unlocked between you two.
          </p>
        </div>

        <div className="space-y-2 pt-2">
          {onOpenChat && (
            <button
              onClick={() => {
                onOpenChat();
                onClose();
              }}
              className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white text-xs font-semibold shadow-md shadow-rose-200/50 transition-all"
            >
              Start Direct Message 💬
            </button>
          )}
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-full border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
