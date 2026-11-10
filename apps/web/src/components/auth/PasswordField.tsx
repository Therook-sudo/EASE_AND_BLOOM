'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Check } from 'lucide-react';

/** Same rules the server checks */
export const PASSWORD_RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'An uppercase and a lowercase letter', test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { label: 'A number', test: (p) => /[0-9]/.test(p) },
  { label: 'A symbol, like ! @ # $', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

export const passwordIsStrong = (p: string) => PASSWORD_RULES.every((r) => r.test(p)) && p.length <= 128;

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  placeholder?: string;
  /** Show the live checklist of password rules under the box */
  showRules?: boolean;
  autoFocus?: boolean;
}

export function PasswordField({ label, value, onChange, autoComplete, placeholder, showRules, autoFocus }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="block text-xs font-semibold text-[#2C2623] mb-1">{label}</label>
      <div className="relative">
        <input
          type={visible ? 'text' : 'password'}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          maxLength={128}
          placeholder={placeholder}
          className="w-full pl-3.5 pr-10 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] focus:ring-1 focus:ring-[#FE6CC5] transition-all"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-600"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {showRules && (
        <ul className="pt-2 space-y-1" aria-label="Your password needs">
          <li className="text-[11px] font-semibold text-stone-500">Your password needs:</li>
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(value);
            return (
              <li key={r.label} className={`flex items-center gap-1.5 text-[11px] ${ok ? 'text-emerald-700' : 'text-stone-500'}`}>
                <span
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                    ok ? 'bg-emerald-500 text-white' : 'border border-stone-300'
                  }`}
                >
                  {ok && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span>{r.label}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
