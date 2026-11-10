'use client';

import React, { useEffect, useState } from 'react';
import { Mail, KeyRound, ChevronRight, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import { toast } from '../ui/Toast';
import { PasswordField, passwordIsStrong } from '../auth/PasswordField';

interface Me {
  email: string;
  hasPassword?: boolean;
  passwordChangedAt?: string | null;
}

/** Settings > Account: her email, and change (or set) her password. */
export function AccountSecurityCard() {
  const { isAuthenticated, setAuth } = useAuthStore();
  const [me, setMe] = useState<Me | null>(null);
  const [changing, setChanging] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    apiRequest<Me>('/auth/me')
      .then(setMe)
      .catch(() => setMe(null));
  }, [isAuthenticated]);

  if (!isAuthenticated) return null;

  const closeSheet = () => {
    setChanging(false);
    setCurrent('');
    setNext('');
    setConfirm('');
    setError(null);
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
      closeSheet();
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

  return (
    <div className="bg-white rounded-2xl p-5 border border-[#EBE5DF] space-y-3 shadow-sm">
      <div>
        <h2 className="text-sm font-bold text-[#2C2623]">Account</h2>
        <p className="text-xs text-stone-500">How you sign in</p>
      </div>

      <div className="divide-y divide-[#F0ECE7]">
        {/* Email (read only) */}
        <div className="py-3 first:pt-1 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#2C2623]">Email</p>
            <p className="text-[11px] text-stone-500 truncate">{me?.email || '…'}</p>
          </div>
        </div>

        {/* Password */}
        {me && me.hasPassword === false ? (
          <div className="py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] shrink-0">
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
            onClick={() => setChanging(true)}
            className="w-full py-3 flex items-center justify-between text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
                  Change password
                </p>
                <p className="text-[11px] text-stone-500">
                  {changedOn ? `Last changed ${changedOn}` : 'Keep your account safe'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
          </button>
        )}
      </div>

      {/* Change password sheet */}
      {changing && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm"
          onClick={closeSheet}
        >
          <form
            onSubmit={savePassword}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-base font-bold text-[#2C2623]">Change password</p>
                <p className="text-xs text-stone-500">Your other devices will be signed out.</p>
              </div>
              <button type="button" onClick={closeSheet} className="p-1 text-stone-400 hover:text-stone-700" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
            )}

            <div>
              <PasswordField
                label="Current password"
                value={current}
                onChange={setCurrent}
                autoComplete="current-password"
                autoFocus
              />
              <a href="/forgot-password" className="inline-block pt-1 text-[11px] font-semibold text-[#FE6CC5]">
                Forgot it?
              </a>
            </div>
            <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" showRules />
            <div>
              <PasswordField label="Type it again" value={confirm} onChange={setConfirm} autoComplete="new-password" />
              {confirm.length > 0 && confirm !== next && (
                <p className="text-[11px] text-rose-600 pt-1">These don't match yet.</p>
              )}
            </div>

            <button
              type="submit"
              disabled={!canSave}
              className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save new password'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
