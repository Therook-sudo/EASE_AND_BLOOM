'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { X, ArrowRight, Check } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { BrandLogo } from '../brand/BrandLogo';

export default function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, authModalTab, setAuth } = useAuthStore();
  
  const [tab, setTab] = useState<'register' | 'login'>(
    authModalTab === 'login' ? 'login' : 'register'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [agreedWomanhood, setAgreedWomanhood] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    setTab(authModalTab === 'login' ? 'login' : 'register');
    setError(null);
  }, [authModalTab, isAuthModalOpen]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (tab === 'register' && !agreedWomanhood) {
      setError('Please confirm the community sisterhood pledge to continue.');
      return;
    }

    setLoading(true);

    try {
      if (tab === 'register') {
        const res = await apiRequest<{ user: any; token: string }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            displayName: displayName.trim() || username.trim() || 'Sister',
            username: username.trim() || email.split('@')[0],
          }),
        });
        setAuth(res.user, res.token);
        closeAuthModal();
      } else {
        const res = await apiRequest<{ user: any; token: string }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuth(res.user, res.token);
        closeAuthModal();
      }
    } catch (err: any) {
      setError(err.message || 'Authentication error. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-sm sm:max-w-md bg-white rounded-3xl shadow-xl border border-[#EBE5DF] p-6 sm:p-7 flex flex-col my-auto">
        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-4 right-4 p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand Logo & Subtitle */}
        <div className="text-center pt-2 pb-4">
          <BrandLogo variant="auth" />
        </div>

        {/* Tab Switcher (Cream pill) */}
        <div className="bg-[#FAF5F0] p-1 rounded-full flex border border-[#EFE8E1] mb-5">
          <button
            type="button"
            onClick={() => { setTab('register'); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-full transition-all ${
              tab === 'register'
                ? 'bg-white text-[#5B103F] shadow-sm font-bold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => { setTab('login'); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-full transition-all ${
              tab === 'login'
                ? 'bg-white text-[#5B103F] shadow-sm font-bold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Sign In
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-2xl">
            {error}
          </div>
        )}

        {/* CREATE ACCOUNT FORM */}
        {tab === 'register' ? (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Social Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setError('Google sign in will connect once live OAuth client is configured.')}
                className="flex items-center justify-center space-x-2 py-2.5 px-3 bg-white hover:bg-stone-50 border border-[#EBE5DF] rounded-xl text-xs font-semibold text-stone-700 shadow-sm transition-colors"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Google</span>
              </button>
              <button
                type="button"
                onClick={() => setError('Apple sign in will connect once Apple Developer credentials are configured.')}
                className="flex items-center justify-center space-x-2 py-2.5 px-3 bg-white hover:bg-stone-50 border border-[#EBE5DF] rounded-xl text-xs font-semibold text-stone-700 shadow-sm transition-colors"
              >
                <svg className="w-4 h-4 shrink-0 fill-current text-stone-900" viewBox="0 0 170 170">
                  <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.04-7.69-7.86-12-14.46-6.19-9.5-11.02-20.08-14.51-31.75-3.48-11.66-5.22-22.61-5.22-32.84 0-14.65 3.9-26.68 11.71-36.1 7.8-9.42 17.52-14.25 29.15-14.48 4.79 0 10.15 1.25 16.08 3.75 5.92 2.5 9.87 3.81 11.83 3.94 1.74-.13 5.77-1.48 12.1-4.06 6.32-2.58 11.51-3.76 15.57-3.53 11.77.76 21.04 4.89 27.8 12.38-10.22 6.19-15.22 14.78-15 25.75.22 8.59 3.53 15.82 9.93 21.7 6.41 5.87 14.15 9.29 23.23 10.27-2.61 7.83-5.88 15.75-9.81 23.76zm-31.42-108.6c0-7.39 2.72-14.18 8.16-20.37 5.43-6.19 12.28-10.16 20.55-11.91 1.09 7.61-1.03 14.62-6.36 21.03-5.32 6.41-12.44 10.37-21.35 11.88-.22-.21-.66-.42-1-.63z" />
                </svg>
                <span>Apple</span>
              </button>
            </div>

            {/* Divider */}
            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-[#EBE5DF]"></div>
              <span className="flex-shrink mx-3 text-[11px] text-stone-400">or sign up with email</span>
              <div className="flex-grow border-t border-[#EBE5DF]"></div>
            </div>

            {/* Your name */}
            <div>
              <label className="block text-xs font-semibold text-[#2C2623] mb-1">Your name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Adaeze Okafor"
                className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
              />
            </div>

            {/* Username */}
            <div>
              <label className="block text-xs font-semibold text-[#2C2623] mb-1">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="adaeze_o"
                className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
              />
            </div>

            {/* Email */}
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

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-[#2C2623] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
              />
            </div>

            {/* Pink Womanhood Checkbox Card */}
            <div
              onClick={() => setAgreedWomanhood(!agreedWomanhood)}
              className="bg-[#FFF0F7] border border-[#FCE7F3] rounded-2xl p-3 flex items-start space-x-2.5 cursor-pointer select-none"
            >
              <div
                className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 transition-colors ${
                  agreedWomanhood ? 'bg-[#FE6CC5] text-white' : 'border border-stone-300 bg-white'
                }`}
              >
                {agreedWomanhood && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              <p className="text-xs text-[#2C2623] leading-snug">
                I&apos;m a woman, and I&apos;ll help keep this space kind, honest and safe for every sister here.
              </p>
            </div>

            {/* Terms & Privacy Note */}
            <p className="text-[11px] text-stone-500 text-center leading-relaxed">
              By creating an account, you agree to our{' '}
              <Link href="/terms" onClick={closeAuthModal} className="text-[#FE6CC5] underline hover:text-[#E02885]">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy" onClick={closeAuthModal} className="text-[#FE6CC5] underline hover:text-[#E02885]">
                Privacy Policy
              </Link>.
            </p>

            {/* Continue Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-[#FE6CC5] hover:bg-[#E02885] active:scale-[0.99] text-white font-bold rounded-full text-xs sm:text-sm shadow-md transition-all flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <span>{loading ? 'Creating account...' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          /* SIGN IN FORM */
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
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

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-[#2C2623] mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
              />
            </div>

            {/* Forgot password */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => alert('Password reset link will be sent to your email.')}
                className="text-xs font-semibold text-[#FE6CC5] hover:text-[#E02885] transition-colors"
              >
                Forgot password?
              </button>
            </div>

            {/* Continue Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-[#FE6CC5] hover:bg-[#E02885] active:scale-[0.99] text-white font-bold rounded-full text-xs sm:text-sm shadow-md transition-all flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <span>{loading ? 'Signing in...' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {/* Divider */}
            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-[#EBE5DF]"></div>
              <span className="flex-shrink mx-3 text-[11px] text-stone-400">or sign in with</span>
              <div className="flex-grow border-t border-[#EBE5DF]"></div>
            </div>

            {/* Social Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setError('Google sign in will connect once live OAuth client is configured.')}
                className="flex items-center justify-center space-x-2 py-2.5 px-3 bg-white hover:bg-stone-50 border border-[#EBE5DF] rounded-xl text-xs font-semibold text-stone-700 shadow-sm transition-colors"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Google</span>
              </button>
              <button
                type="button"
                onClick={() => setError('Apple sign in will connect once Apple Developer credentials are configured.')}
                className="flex items-center justify-center space-x-2 py-2.5 px-3 bg-white hover:bg-stone-50 border border-[#EBE5DF] rounded-xl text-xs font-semibold text-stone-700 shadow-sm transition-colors"
              >
                <svg className="w-4 h-4 shrink-0 fill-current text-stone-900" viewBox="0 0 170 170">
                  <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.69-3.04-7.69-7.86-12-14.46-6.19-9.5-11.02-20.08-14.51-31.75-3.48-11.66-5.22-22.61-5.22-32.84 0-14.65 3.9-26.68 11.71-36.1 7.8-9.42 17.52-14.25 29.15-14.48 4.79 0 10.15 1.25 16.08 3.75 5.92 2.5 9.87 3.81 11.83 3.94 1.74-.13 5.77-1.48 12.1-4.06 6.32-2.58 11.51-3.76 15.57-3.53 11.77.76 21.04 4.89 27.8 12.38-10.22 6.19-15.22 14.78-15 25.75.22 8.59 3.53 15.82 9.93 21.7 6.41 5.87 14.15 9.29 23.23 10.27-2.61 7.83-5.88 15.75-9.81 23.76zm-31.42-108.6c0-7.39 2.72-14.18 8.16-20.37 5.43-6.19 12.28-10.16 20.55-11.91 1.09 7.61-1.03 14.62-6.36 21.03-5.32 6.41-12.44 10.37-21.35 11.88-.22-.21-.66-.42-1-.63z" />
                </svg>
                <span>Apple</span>
              </button>
            </div>
          </form>
        )}

        {/* Footer Guarantee */}
        <div className="mt-6 pt-3 text-center space-y-0.5">
          <p className="text-xs text-stone-500 font-medium">Built for women, by women.</p>
          <p className="text-[11px] text-stone-400">&copy; 2026 Ease &amp; Bloom. No ads. No algorithm games.</p>
        </div>
      </div>
    </div>
  );
}
