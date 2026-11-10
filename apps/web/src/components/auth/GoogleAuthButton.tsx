'use client';

import React, { useState } from 'react';
import { useGoogleLogin, useGoogleOAuth } from '@react-oauth/google';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import { toast } from '../ui/Toast';

interface Props {
  onSuccess?: (info: { isNewUser: boolean }) => void;
  /** On Create Account: both boxes must be ticked before Google can make an account */
  consent?: { acceptedTerms: boolean; acceptedDataConsent: boolean };
  onError?: (err: string) => void;
  className?: string;
}

export function GoogleAuthButton({ onSuccess, onError, consent, className = '' }: Props) {
  const { setAuth } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const { clientId } = useGoogleOAuth();

  const googleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setLoading(true);
      try {
        const res = await apiRequest<{ user: any; token: string; isNewUser?: boolean }>('/auth/google', {
          method: 'POST',
          body: JSON.stringify({
            credential: tokenResponse.access_token,
            acceptedTerms: consent?.acceptedTerms === true,
            acceptedDataConsent: consent?.acceptedDataConsent === true,
          }),
        });

        setAuth(res.user, res.token);
        onSuccess?.({ isNewUser: Boolean(res.isNewUser) });
      } catch (err: any) {
        onError?.(err.message || 'Google sign-in failed. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    onError: () => {
      onError?.('Google authorization was cancelled or failed.');
    },
  });

  const handleClick = () => {
    if (consent && !(consent.acceptedTerms && consent.acceptedDataConsent)) {
      onError?.('Please tick both boxes below to create your account.');
      return;
    }
    if (!clientId || clientId.includes('dummy')) {
      toast(
        'Google Sign-In is configured! Please add GOOGLE_CLIENT_ID to your server environment (.env).',
        'info'
      );
      return;
    }
    googleLogin();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={`flex items-center justify-center space-x-2 py-2.5 px-3 bg-white hover:bg-stone-50 border border-[#EBE5DF] rounded-xl text-xs font-semibold text-stone-700 shadow-sm transition-colors ${className}`}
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
      <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
    </button>
  );
}
