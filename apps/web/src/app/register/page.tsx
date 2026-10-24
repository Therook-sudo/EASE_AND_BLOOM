'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Mail, User, Shield, Sparkles, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const { setAuth, openQuizModal } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await apiRequest<{ user: any; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName, username }),
      });
      setAuth(res.user, res.token);
      router.push('/');
      openQuizModal();
    } catch (err: any) {
      setError(err.message || 'Failed to create account. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-[#EBE5DF]">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center justify-center w-16 h-16 mb-3 hover:scale-105 transition-transform">
            <img
              src="/logo/logo-flower.svg"
              alt="Ease & Bloom"
              className="w-16 h-16 object-contain filter drop-shadow-sm"
            />
          </Link>
          <h1 className="font-serif text-2xl font-bold text-[#5B103F] tracking-tight">
            Join the Sanctuary
          </h1>
          <p className="text-xs text-stone-500 mt-1.5 max-w-xs mx-auto leading-relaxed">
            Create your account to connect with ~170 women in a peaceful, respectful sanctuary.
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Your Name or Preferred Sister Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                placeholder="Sarah Johnson"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-2xl bg-stone-50 border border-[#EBE5DF] focus:outline-none focus:ring-2 focus:ring-[#FE6CC5]/40 text-[#2C2623]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Username Handle
            </label>
            <div className="relative">
              <span className="text-stone-400 text-xs font-mono absolute left-3.5 top-3.5">@</span>
              <input
                type="text"
                required
                placeholder="sarah_j"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                className="w-full pl-8 pr-4 py-2.5 text-xs sm:text-sm rounded-2xl bg-stone-50 border border-[#EBE5DF] focus:outline-none focus:ring-2 focus:ring-[#FE6CC5]/40 text-[#2C2623]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                placeholder="sister@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-2xl bg-stone-50 border border-[#EBE5DF] focus:outline-none focus:ring-2 focus:ring-[#FE6CC5]/40 text-[#2C2623]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-2xl bg-stone-50 border border-[#EBE5DF] focus:outline-none focus:ring-2 focus:ring-[#FE6CC5]/40 text-[#2C2623]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3.5 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white text-xs sm:text-sm font-semibold shadow-md shadow-rose-200/50 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center space-x-2"
          >
            <span>{loading ? 'Creating Account…' : 'Continue to Verification Quiz'}</span>
            <Sparkles className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#EBE5DF] text-center">
          <p className="text-xs text-stone-500">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-[#FE6CC5] hover:underline">
              Sign In →
            </Link>
          </p>
        </div>

        <div className="mt-4 text-center text-[11px] text-stone-400 flex items-center justify-center space-x-1.5">
          <Shield className="w-3.5 h-3.5 text-[#6B8E78]" />
          <span>Women-only sanctuary with a quick 3-question vibe check.</span>
        </div>
      </div>
    </div>
  );
}
