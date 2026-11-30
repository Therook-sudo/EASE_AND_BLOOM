'use client';

import React, { useEffect, useState } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { apiRequest, SESSION_EXPIRED_EVENT } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import { ToastProvider, toast } from '../ui/Toast';
import { InstallAppPrompt } from '../pwa/InstallAppPrompt';
import { AppBadgeSync } from '../pwa/AppBadgeSync';
import { AdCookieConsent } from '../consent/AdCookieConsent';
import { NotificationNudge } from '../pwa/NotificationNudge';
import { FollowSuggestions } from '../onboarding/FollowSuggestions';
import { ChallengeWatcher } from '../challenge/ChallengeWatcher';

const FALLBACK_DUMMY_ID = '1234567890-dummyclientidforbuild.apps.googleusercontent.com';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [clientId, setClientId] = useState<string>(() => {
    return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
  });

  // Restore the saved sign-in on every page (not just the home page), so
  // opening /messages or a profile directly still knows who she is.
  useEffect(() => {
    useAuthStore.getState().initialize();

    // If her saved sign-in stops working, sign out cleanly and ask her to sign in again
    let handled = false;
    const onExpired = () => {
      if (handled || !useAuthStore.getState().isAuthenticated) return;
      handled = true;
      useAuthStore.getState().logout();
      toast('Please sign in again', 'info');
      setTimeout(() => (handled = false), 3000);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

    // Check the saved sign-in is still good (fires the event above if not)
    if (useAuthStore.getState().isAuthenticated) {
      apiRequest('/auth/me').catch(() => {});
    }
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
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
        <FollowSuggestions />
        <InstallAppPrompt />
        <AppBadgeSync />
        <AdCookieConsent />
        <NotificationNudge />
        <ChallengeWatcher />
      </ToastProvider>
    </GoogleOAuthProvider>
  );
}
