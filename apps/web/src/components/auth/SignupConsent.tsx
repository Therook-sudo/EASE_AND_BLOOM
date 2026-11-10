'use client';

import React from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';

export interface ConsentState {
  acceptedTerms: boolean;
  acceptedDataConsent: boolean;
}

export const NO_CONSENT: ConsentState = { acceptedTerms: false, acceptedDataConsent: false };
export const consentGiven = (c: ConsentState) => c.acceptedTerms && c.acceptedDataConsent;
export const CONSENT_MISSING = 'Please tick both boxes to create your account.';

/**
 * The two boxes every new member must tick (both start unticked):
 * 1. 18+ and agrees to the Terms and Privacy Policy
 * 2. Consent to health data being stored and to transfers outside Nigeria (Nigeria Data Protection Act)
 */
export function SignupConsent({
  value,
  onChange,
  onOpenLink,
}: {
  value: ConsentState;
  onChange: (next: ConsentState) => void;
  /** Called when a Terms/Privacy link is tapped (e.g. to close a pop-up) */
  onOpenLink?: () => void;
}) {
  const link = (href: string, label: string) => (
    <Link
      href={href}
      target="_blank"
      onClick={(e) => {
        e.stopPropagation();
        onOpenLink?.();
      }}
      className="font-semibold text-[#E0399B] underline"
    >
      {label}
    </Link>
  );

  return (
    <div className="space-y-2">
      <ConsentBox
        checked={value.acceptedTerms}
        onToggle={() => onChange({ ...value, acceptedTerms: !value.acceptedTerms })}
      >
        I&apos;m 18 or older, and I agree to the {link('/terms', 'Terms of Service')} and{' '}
        {link('/privacy', 'Privacy Policy')}.
      </ConsentBox>
      <ConsentBox
        checked={value.acceptedDataConsent}
        onToggle={() => onChange({ ...value, acceptedDataConsent: !value.acceptedDataConsent })}
      >
        I agree to Ease &amp; Bloom storing the health details I choose to share, and to my data being stored outside
        Nigeria, as the Privacy Policy explains.
      </ConsentBox>
    </div>
  );
}

function ConsentBox({
  checked,
  onToggle,
  children,
}: {
  checked: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      role="checkbox"
      aria-checked={checked}
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onToggle();
        }
      }}
      className={`rounded-2xl p-3 flex items-start space-x-2.5 cursor-pointer select-none border transition-colors ${
        checked ? 'bg-[#FFF0F7] border-[#FCE7F3]' : 'bg-white border-[#EBE5DF]'
      }`}
    >
      <div
        className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 transition-colors ${
          checked ? 'bg-[#FE6CC5] text-white' : 'border border-stone-300 bg-white'
        }`}
      >
        {checked && <Check className="w-3 h-3 stroke-[3]" />}
      </div>
      <p className="text-xs text-[#2C2623] leading-snug">{children}</p>
    </div>
  );
}
