'use client';

import React from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const googleClientId =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    '1234567890-dummyclientidforbuild.apps.googleusercontent.com';

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      {children}
    </GoogleOAuthProvider>
  );
}
