'use client';

import React, { useEffect, useState } from 'react';
import { getPushState, enablePush, disablePush, PushState } from '../../lib/push';
import { toast } from '../ui/Toast';

const HINT: Record<PushState, string> = {
  on: 'You’ll get an alert and a pink count on the app icon for messages, replies and requests.',
  off: 'Get an alert and a pink count on the app icon, even when the app is closed.',
  'needs-install':
    'On iPhone, first add Ease & Bloom to your Home Screen (Share → Add to Home Screen), then open it from there and turn this on.',
  blocked: 'Notifications are blocked for this app. Allow them in your phone or browser settings, then come back.',
  unsupported: 'This browser can’t show notifications. Try Chrome, or the app on your Home Screen.',
  'server-off': 'Phone notifications are coming soon.',
};

/** The switch for phone/computer alerts (Web Push) on this device. */
export function PushNotificationsRow() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPushState()
      .then(setState)
      .catch(() => setState('unsupported'));
  }, []);

  const canToggle = state === 'on' || state === 'off';
  const isOn = state === 'on';

  const toggle = async () => {
    if (!canToggle || busy) return;
    setBusy(true);
    try {
      const next = isOn ? await disablePush() : await enablePush();
      setState(next);
      if (next === 'on') toast('Notifications are on for this device.', 'success');
      else if (next === 'blocked') toast('Notifications were blocked. You can allow them in settings.', 'error');
    } catch (err: any) {
      toast(err?.message || 'Could not change notifications. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center justify-between">
      <div className="pr-3">
        <p className="text-xs font-semibold text-[#2C2623]">Phone notifications</p>
        <p className="text-[11px] text-stone-500">{state ? HINT[state] : 'Checking this device…'}</p>
      </div>
      {canToggle && (
        <button
          type="button"
          role="switch"
          aria-checked={isOn}
          aria-label="Phone notifications"
          onClick={toggle}
          disabled={busy}
          className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 disabled:opacity-60 ${
            isOn ? 'bg-[#6D2AA1]' : 'bg-stone-300'
          }`}
        >
          <div
            className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
              isOn ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      )}
    </div>
  );
}
