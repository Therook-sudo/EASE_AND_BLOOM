'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { AccountSettingsModal } from '../../components/settings/AccountSettingsModal';

export default function SettingsPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#FAF7F5]">
      <AccountSettingsModal
        isOpen={true}
        onClose={() => router.push('/')}
        onSignOut={() => router.push('/')}
      />
    </div>
  );
}
