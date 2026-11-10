'use client';

import React, { useEffect, useState } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import { ToastProvider } from '../ui/Toast';
import { InstallAppPrompt } from '../pwa/InstallAppPrompt';

const FALLBACK_DUMMY_ID = '1234567890-dummyclientidforbuild.apps.googleusercontent.com';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [clientId, setClientId] = useState<string>(() => {
    return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
  });

  // Restore the saved sign-in on every page (not just the home page), so
  // opening /messages or a profile directly still knows who she is.
  useEffect(() => {
    useAuthStore.getState().initialize();
  }, []);

  useEffect(() => {
    // If not set at build time or contains dummy, query backend configuration
    if (!clientId || clientId.includes('dummy')) {
      apiRequest<{ clientId: string }>('/auth/google/client-id')
        .then((res) => {
          if (res?.clientId && !res.clientId.includes('dummy')) {
            setClientId(res.clientId);
          }
        })
        .catch(() => {
          // Graceful fallback if backend is momentarily unreachable
        });
    }
  }, [clientId]);

  return (
    <GoogleOAuthProvider clientId={clientId || FALLBACK_DUMMY_ID}>
      <ToastProvider>
        {children}
        <InstallAppPrompt />
      </ToastProvider>
    </GoogleOAuthProvider>
  );
}
