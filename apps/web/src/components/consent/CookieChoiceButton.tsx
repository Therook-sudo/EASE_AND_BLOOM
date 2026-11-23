'use client';

import React, { useEffect, useState } from 'react';
import { getAdConsent, setAdConsent, AdConsent, CONSENT_CHANGED_EVENT } from '../../lib/meta-pixel';

/** On the privacy page: see and change the advert-cookie choice at any time. */
export function CookieChoiceButton() {
  const [consent, setConsent] = useState<AdConsent>(null);

  useEffect(() => {
    setConsent(getAdConsent());
    const onChange = () => setConsent(getAdConsent());
    window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      <span className="text-xs text-stone-500">
        Your choice on this device:{' '}
        <strong className="text-[#2C2623]">
          {consent === 'granted' ? 'Allowed' : consent === 'denied' ? 'Not allowed' : 'Not chosen yet'}
        </strong>
      </span>
      {consent === 'granted' ? (
        <button
          type="button"
          onClick={() => setAdConsent('denied')}
          className="px-3 py-1.5 rounded-full border border-[#EBE5DF] text-xs font-bold text-[#2C2623] hover:bg-[#FAF7F5]"
        >
          Turn off advert cookies
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setAdConsent('granted')}
          className="px-3 py-1.5 rounded-full border border-[#EBE5DF] text-xs font-bold text-[#2C2623] hover:bg-[#FAF7F5]"
        >
          Allow advert cookies
        </button>
      )}
    </div>
  );
}
