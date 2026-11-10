'use client';

import React, { useState } from 'react';
import { showSignupWelcome } from '../../components/onboarding/FollowSuggestions';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { GoogleAuthButton } from '../../components/auth/GoogleAuthButton';
import { toast } from '../../components/ui/Toast';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await apiRequest<{ user: any; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuth(res.user, res.token);
      router.push('/');
    } catch (err: any) {
      setError(err.message || 'Failed to sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-sm sm:max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-[#EBE5DF]">
        {/* Brand Header */}
        <div className="text-center pt-2 pb-5">
          <BrandLogo variant="auth" />
        </div>

        {/* Tab Switcher */}
        <div className="bg-[#FAF5F0] p-1 rounded-full flex border border-[#EFE8E1] mb-6">
          <Link
            href="/register"
            className="flex-1 py-2 text-center text-xs font-semibold rounded-full text-stone-500 hover:text-stone-800 transition-all"
          >
            Create Account
          </Link>
          <div className="flex-1 py-2 text-center text-xs font-bold rounded-full bg-white text-[#5B103F] shadow-sm">
            Sign In
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#2C2623] mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#2C2623] mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
            />
          </div>

          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-[#FE6CC5] hover:text-[#E02885] transition-colors"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-[#FE6CC5] hover:bg-[#E02885] active:scale-[0.99] text-white font-bold rounded-full text-xs sm:text-sm shadow-md transition-all flex items-center justify-center space-x-1.5 disabled:opacity-50"
          >
            <span>{loading ? 'Signing in...' : 'Continue'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Divider */}
        <div className="relative flex py-4 items-center">
          <div className="flex-grow border-t border-[#EBE5DF]"></div>
          <span className="flex-shrink mx-3 text-[11px] text-stone-400">or sign in with</span>
          <div className="flex-grow border-t border-[#EBE5DF]"></div>
        </div>

        {/* Social Buttons */}
        <div className="grid grid-cols-1 gap-2.5">
          <GoogleAuthButton
            onSuccess={({ isNewUser }) => {
              router.push('/');
              if (isNewUser) showSignupWelcome();
            }}
            onError={(msg) => setError(msg)}
          />
        </div>

        {/* Footer */}
        <div className="mt-8 pt-4 text-center space-y-0.5">
          <p className="text-xs text-stone-500 font-medium">Built for women, by women.</p>
          <p className="text-[11px] text-stone-400">&copy; 2026 Ease &amp; Bloom.</p>
        </div>
      </div>
    </div>
  );
}
