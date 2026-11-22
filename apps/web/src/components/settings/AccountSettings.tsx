'use client';

import React, { useEffect, useState } from 'react';
import { Mail, KeyRound, ChevronRight, ChevronLeft, X, Trash2, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import { toast } from '../ui/Toast';
import { PasswordField, passwordIsStrong } from '../auth/PasswordField';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

interface Me {
  email: string;
  hasPassword?: boolean;
  passwordChangedAt?: string | null;
}

/** Her email and whether she has a password (Google sign-ups may not) */
function useMe() {
  const { isAuthenticated } = useAuthStore();
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    if (!isAuthenticated) return;
    apiRequest<Me>('/auth/me')
      .then(setMe)
      .catch(() => setMe(null));
  }, [isAuthenticated]);
  return [me, setMe] as const;
}

/** Bottom sheet shell shared by the account panels */
function Sheet({ onClose, children, onSubmit }: { onClose: () => void; children: React.ReactNode; onSubmit?: (e: React.FormEvent) => void }) {
  const Inner = onSubmit ? 'form' : 'div';
  // The sheet only exists while open, so it always freezes the page behind it
  useBodyScrollLock(true);
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <Inner
        onSubmit={onSubmit}
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200 max-h-[90vh] overflow-y-auto text-left"
      >
        {children}
      </Inner>
    </div>
  );
}

/**
 * Settings > Account: a single row. Tapping it shows her email and password,
 * and from there she can change (or set) her password.
 */
export function AccountRow() {
  const { isAuthenticated, setAuth } = useAuthStore();
  const [me, setMe] = useMe();
  const [view, setView] = useState<'closed' | 'account' | 'password'>('closed');
  const [sendingLink, setSendingLink] = useState(false);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isAuthenticated) return null;

  const resetPasswordForm = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setError(null);
  };
  const close = () => {
    setView('closed');
    resetPasswordForm();
  };

  const canSave = current.length > 0 && passwordIsStrong(next) && next === confirm && !saving;

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ message: string; token: string; user: any }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      // Keep this device signed in with its fresh sign-in
      setAuth(res.user, res.token);
      setMe((m) => (m ? { ...m, passwordChangedAt: new Date().toISOString() } : m));
      resetPasswordForm();
      setView('account');
      toast(res.message, 'success');
    } catch (err: any) {
      setError(err.message || 'Could not change your password.');
    } finally {
      setSaving(false);
    }
  };

  const sendSetPasswordLink = async () => {
    setSendingLink(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/send-password-link', { method: 'POST' });
      toast(res.message, 'success');
    } catch (err: any) {
      toast(err.message || 'Could not send the link.', 'error');
    } finally {
      setSendingLink(false);
    }
  };

  const changedOn = me?.passwordChangedAt
    ? new Date(me.passwordChangedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  const iconCircle = 'w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] shrink-0';

  return (
    <>
      <button
        type="button"
        onClick={() => setView('account')}
        className="w-full px-5 py-4 bg-white rounded-2xl border border-[#EBE5DF] shadow-sm flex items-center justify-between text-left group"
      >
        <div className="flex items-center gap-3">
          <div className={iconCircle}>
            <UserRound className="w-4 h-4" />
          </div>
          <p className="text-sm font-bold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">Account</p>
        </div>
        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
      </button>

      {/* Account: email and password */}
      {view === 'account' && (
        <Sheet onClose={close}>
          <div className="flex items-center justify-between">
            <p className="text-base font-bold text-[#2C2623]">Account</p>
            <button type="button" onClick={close} className="p-1 text-stone-400 hover:text-stone-700" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="divide-y divide-[#F0ECE7]">
            <div className="py-3 flex items-center gap-3">
              <div className={iconCircle}>
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#2C2623]">Email</p>
                <p className="text-[11px] text-stone-500 truncate">{me?.email || '…'}</p>
              </div>
            </div>

            {me && me.hasPassword === false ? (
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={iconCircle}>
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#2C2623]">Password</p>
                    <p className="text-[11px] text-stone-500">You sign in with Google</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={sendingLink}
                  onClick={sendSetPasswordLink}
                  className="px-3 py-1.5 rounded-full bg-[#FFF0F7] text-[#5B103F] border border-[#FCE7F3] text-[11px] font-bold shrink-0 disabled:opacity-50"
                >
                  {sendingLink ? 'Sending…' : 'Set a password'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setView('password')}
                className="w-full py-3 flex items-center justify-between text-left group"
              >
                <div className="flex items-center gap-3">
                  <div className={iconCircle}>
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
                      Password
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {changedOn ? `Last changed ${changedOn}` : 'Change your password'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
              </button>
            )}
          </div>
        </Sheet>
      )}

      {/* Change password */}
      {view === 'password' && (
        <Sheet onClose={close} onSubmit={savePassword}>
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-2">
              <button
                type="button"
                onClick={() => {
                  resetPasswordForm();
                  setView('account');
                }}
                className="p-1 -ml-1 text-stone-500 hover:text-stone-800"
                aria-label="Back"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div>
                <p className="text-base font-bold text-[#2C2623]">Change password</p>
                <p className="text-xs text-stone-500">Your other devices will be signed out.</p>
              </div>
            </div>
            <button type="button" onClick={close} className="p-1 text-stone-400 hover:text-stone-700" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          {error && <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}

          <div>
            <PasswordField label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />
            <a href="/forgot-password" className="inline-block pt-1 text-[11px] font-semibold text-[#FE6CC5]">
              Forgot it?
            </a>
          </div>
          <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" showRules />
          <div>
            <PasswordField label="Type it again" value={confirm} onChange={setConfirm} autoComplete="new-password" />
            {confirm.length > 0 && confirm !== next && <p className="text-[11px] text-rose-600 pt-1">These don't match yet.</p>}
          </div>

          <button
            type="submit"
            disabled={!canSave}
            className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save new password'}
          </button>
        </Sheet>
      )}
    </>
  );
}

/** "Delete my account" confirmation: her password, or typing DELETE for Google accounts. */
export function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { logout } = useAuthStore();
  const [me] = useMe();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usesPassword = me?.hasPassword !== false;
  const canDelete = usesPassword ? input.length > 0 : input.trim().toUpperCase() === 'DELETE';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelete || busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/auth/delete-account', {
        method: 'POST',
        body: JSON.stringify(usesPassword ? { password: input } : { confirmation: input }),
      });
      logout();
      onClose();
      router.push('/');
      toast('Your account has been deleted. Take care', 'success');
    } catch (err: any) {
      setError(err.message || 'Could not delete your account.');
      setBusy(false);
    }
  };

  return (
    <Sheet onClose={onClose} onSubmit={submit}>
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Trash2 className="w-5 h-5" />
        </div>
        <p className="text-base font-bold text-[#2C2623]">Delete your account?</p>
        <p className="text-xs text-stone-500 leading-relaxed">
          This permanently deletes your profile, posts, replies, likes, messages and photos. It can&apos;t be undone.
        </p>
      </div>

      {error && <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}

      {usesPassword ? (
        <PasswordField label="Enter your password to confirm" value={input} onChange={setInput} autoComplete="current-password" />
      ) : (
        <div>
          <label className="block text-xs font-semibold text-[#2C2623] mb-1">Type DELETE to confirm</label>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="DELETE"
            className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-sm text-stone-800 placeholder-stone-300 focus:outline-none focus:border-rose-400 focus:ring-1 focus:ring-rose-400"
          />
        </div>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
        >
          Keep my account
        </button>
        <button
          type="submit"
          disabled={!canDelete || busy}
          className="w-full py-2.5 rounded-full border border-rose-200 bg-white text-rose-600 text-sm font-bold hover:bg-rose-50 transition-colors disabled:opacity-40"
        >
          {busy ? 'Deleting…' : 'Delete my account'}
        </button>
      </div>
    </Sheet>
  );
}
