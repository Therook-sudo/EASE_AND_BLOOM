'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { BrandLogo } from '../../components/brand/BrandLogo';

/** "Forgot password?": we email a link that works once, for 30 minutes. */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [mailConfigured, setMailConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; mailConfigured?: boolean }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setMailConfigured(res.mailConfigured !== false);
      setSentMessage(res.message);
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

        {sentMessage ? (
          <div className="text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#FFF0F7] text-[#FE6CC5] flex items-center justify-center mx-auto">
              <MailCheck className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-[#2C2623]">Check your email</h1>
            <p className="text-sm text-stone-600 leading-relaxed">{sentMessage}</p>
            {!mailConfigured && (
              <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-2xl px-3 py-2 leading-relaxed">
                Our email service is not connected yet, so no link could be sent. Please contact
                support and we will help you get back in.
              </p>
            )}
            <p className="text-xs text-stone-400">Not there? Check your spam folder, or try again in a few minutes.</p>
            <Link
              href="/login"
              className="block w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-lg font-bold text-[#2C2623] text-center">Forgot your password?</h1>
            <p className="text-sm text-stone-500 text-center pt-1 pb-5">
              Enter the email you signed up with and we'll send you a link to choose a new one.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#2C2623] mb-1">Email</label>
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !email.trim()}
                className="w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors disabled:opacity-50"
              >
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
              <Link href="/login" className="block text-center text-xs font-semibold text-stone-500 hover:text-stone-700">
                Back to sign in
              </Link>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
