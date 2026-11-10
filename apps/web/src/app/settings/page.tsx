'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { AccountSettingsModal } from '../../components/settings/AccountSettingsModal';
import { useAuthStore } from '../../lib/auth-store';

export default function SettingsPage() {
  const router = useRouter();
  const logout = useAuthStore((s) => s.logout);

  return (
    <div className="min-h-screen bg-[#FAF7F5]">
      <AccountSettingsModal
        isOpen={true}
        onClose={() => router.push('/')}
        onSignOut={() => {
          logout();
          router.push('/');
        }}
      />
    </div>
  );
}
