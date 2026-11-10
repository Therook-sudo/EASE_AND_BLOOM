'use client';

import React, { useState } from 'react';
import { showWelcomeInstall } from '../pwa/InstallAppPrompt';
import Link from 'next/link';
import { X, ArrowRight, Check } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { BrandLogo } from '../brand/BrandLogo';
import { GoogleAuthButton } from './GoogleAuthButton';
import { SignupConsent, ConsentState, NO_CONSENT, consentGiven, CONSENT_MISSING } from './SignupConsent';
import { toast } from '../ui/Toast';

export default function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, authModalTab, setAuth } = useAuthStore();
  
  const [tab, setTab] = useState<'register' | 'login'>(
    authModalTab === 'login' ? 'login' : 'register'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [consent, setConsent] = useState<ConsentState>(NO_CONSENT);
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

    if (tab === 'register' && !consentGiven(consent)) {
      setError(CONSENT_MISSING);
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
            ...consent,
          }),
        });
        setAuth(res.user, res.token);
        closeAuthModal();
        showWelcomeInstall();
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
            <div className="grid grid-cols-1 gap-2.5">
              <GoogleAuthButton
                consent={consent}
                onSuccess={({ isNewUser }) => {
                  closeAuthModal();
                  if (isNewUser) showWelcomeInstall();
                }}
                onError={(msg) => setError(msg)}
              />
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
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
              />
            </div>

            {/* Both boxes must be ticked to sign up */}
            <SignupConsent value={consent} onChange={setConsent} />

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
                placeholder="Your password"
                className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
              />
            </div>

            {/* Forgot password */}
            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                onClick={closeAuthModal}
                className="text-xs font-semibold text-[#FE6CC5] hover:text-[#E02885] transition-colors"
              >
                Forgot password?
              </Link>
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
            <div className="grid grid-cols-1 gap-2.5">
              <GoogleAuthButton
                onSuccess={({ isNewUser }) => {
                  closeAuthModal();
                  if (isNewUser) showWelcomeInstall();
                }}
                onError={(msg) => setError(msg)}
              />
            </div>
          </form>
        )}

        {/* Footer Guarantee */}
        <div className="mt-6 pt-3 text-center space-y-0.5">
          <p className="text-xs text-stone-500 font-medium">Built for women, by women.</p>
          <p className="text-[11px] text-stone-400">&copy; 2026 Ease &amp; Bloom.</p>
        </div>
      </div>
    </div>
  );
}
