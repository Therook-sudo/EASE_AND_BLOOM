'use client';

import React, { useEffect, useState } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { apiRequest } from '../../lib/api';
import { ToastProvider } from '../ui/Toast';

const FALLBACK_DUMMY_ID = '1234567890-dummyclientidforbuild.apps.googleusercontent.com';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [clientId, setClientId] = useState<string>(() => {
    return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
  });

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
      <ToastProvider>{children}</ToastProvider>
    </GoogleOAuthProvider>
  );
}
