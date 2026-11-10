'use client';

import React, { useState } from 'react';
import { showWelcomeInstall } from '../../components/pwa/InstallAppPrompt';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { GoogleAuthButton } from '../../components/auth/GoogleAuthButton';
import { SignupConsent, ConsentState, NO_CONSENT, consentGiven, CONSENT_MISSING } from '../../components/auth/SignupConsent';
import { toast } from '../../components/ui/Toast';

export default function RegisterPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState<ConsentState>(NO_CONSENT);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!consentGiven(consent)) {
      setError(CONSENT_MISSING);
      return;
    }

    setLoading(true);

    try {
      const res = await apiRequest<{ user: any; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          displayName: displayName.trim() || username.trim() || 'Sister',
          username: username.trim() || email.split('@')[0],
            ...consent,
          email,
          password,
        }),
      });
      setAuth(res.user, res.token);
      router.push('/');
      showWelcomeInstall();
    } catch (err: any) {
      setError(err.message || 'Failed to register account. Please check your details.');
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
        <div className="bg-[#FAF5F0] p-1 rounded-full flex border border-[#EFE8E1] mb-5">
          <div className="flex-1 py-2 text-center text-xs font-bold rounded-full bg-white text-[#5B103F] shadow-sm">
            Create Account
          </div>
          <Link
            href="/login"
            className="flex-1 py-2 text-center text-xs font-semibold rounded-full text-stone-500 hover:text-stone-800 transition-all"
          >
            Sign In
          </Link>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Social Buttons */}
        <div className="grid grid-cols-1 gap-2.5 mb-4">
          <GoogleAuthButton
            consent={consent}
            onSuccess={({ isNewUser }) => {
              router.push('/');
              if (isNewUser) showWelcomeInstall();
            }}
            onError={(msg) => setError(msg)}
          />
        </div>

        {/* Divider */}
        <div className="relative flex py-1 items-center mb-4">
          <div className="flex-grow border-t border-[#EBE5DF]"></div>
          <span className="flex-shrink mx-3 text-[11px] text-stone-400">or sign up with email</span>
          <div className="flex-grow border-t border-[#EBE5DF]"></div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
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
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
            />
            {/* Live strength checklist — mirrors the API's ValidationPipe rules */}
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
              {[
                { label: '8+ characters', ok: password.length >= 8 },
                { label: 'Uppercase (A-Z)', ok: /[A-Z]/.test(password) },
                { label: 'Lowercase (a-z)', ok: /[a-z]/.test(password) },
                { label: 'Number (0-9)', ok: /[0-9]/.test(password) },
                { label: 'Special character (!@#…)', ok: /[^A-Za-z0-9\s]/.test(password) },
              ].map((rule) => (
                <span
                  key={rule.label}
                  className={`text-[10px] flex items-center space-x-1 transition-colors ${
                    rule.ok ? 'text-emerald-700' : 'text-stone-400'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full flex items-center justify-center text-[8px] font-bold ${
                      rule.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-400'
                    }`}
                  >
                    {rule.ok ? '✓' : '•'}
                  </span>
                  {rule.label}
                </span>
              ))}
            </div>
          </div>

          {/* Both boxes must be ticked to sign up */}
          <SignupConsent value={consent} onChange={setConsent} />

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-[#FE6CC5] hover:bg-[#E02885] active:scale-[0.99] text-white font-bold rounded-full text-xs sm:text-sm shadow-md transition-all flex items-center justify-center space-x-1.5 disabled:opacity-50"
          >
            <span>{loading ? 'Creating account...' : 'Continue'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Footer */}
        <div className="mt-6 pt-4 text-center space-y-0.5">
          <p className="text-xs text-stone-500 font-medium">Built for women, by women.</p>
          <p className="text-[11px] text-stone-400">&copy; 2026 Ease &amp; Bloom.</p>
        </div>
      </div>
    </div>
  );
}
