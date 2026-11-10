'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { PasswordField, passwordIsStrong } from '../../components/auth/PasswordField';

/** Where the emailed link lands: choose a new password. */
export default function ResetPasswordPage() {
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Read the secret, then take it out of the address bar and browser history
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token');
    if (t) {
      setToken(t);
      window.history.replaceState(null, '', '/reset-password');
    }
    setChecked(true);
  }, []);

  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = Boolean(token) && passwordIsStrong(password) && confirm === password && !loading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword: password }),
      });
      setDone(true);
      setToken(null);
      setPassword('');
      setConfirm('');
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-sm sm:max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-[#EBE5DF]">
        <div className="text-center pt-2 pb-5">
          <BrandLogo variant="auth" />
        </div>

        {done ? (
          <div className="text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h1 className="text-lg font-bold text-[#2C2623]">Password updated</h1>
            <p className="text-sm text-stone-600">You can sign in with your new password now.</p>
            <Link
              href="/login"
              className="block w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
            >
              Sign in
            </Link>
          </div>
        ) : checked && !token ? (
          <div className="text-center space-y-4">
            <h1 className="text-lg font-bold text-[#2C2623]">This link isn't complete</h1>
            <p className="text-sm text-stone-600">Open the link from your email again, or ask for a new one.</p>
            <Link
              href="/forgot-password"
              className="block w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
            >
              Get a new link
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-lg font-bold text-[#2C2623] text-center">Choose a new password</h1>
            <p className="text-sm text-stone-500 text-center pt-1 pb-5">
              You'll be signed out on your other devices.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-1">
                <p>{error}</p>
                {/expired|already used/i.test(error) && (
                  <Link href="/forgot-password" className="font-bold underline">
                    Get a new link
                  </Link>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <PasswordField
                label="New password"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                showRules
                autoFocus
              />
              <div>
                <PasswordField
                  label="Type it again"
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                />
                {mismatch && <p className="text-[11px] text-rose-600 pt-1">These don't match yet.</p>}
              </div>
              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors disabled:opacity-50"
              >
                {loading ? 'Saving…' : 'Save new password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
