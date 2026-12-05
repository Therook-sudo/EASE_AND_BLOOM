'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { MailCheck, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { BrandLogo } from '../brand/BrandLogo';

interface EmailPreferences {
  displayName: string;
  emailCommunityActivity: boolean;
  emailWeeklyDigest: boolean;
}

interface Props {
  token: string;
  /** When the link came from a digest's "Unsubscribe", do that on open. */
  unsubscribe: 'digest' | null;
}

/**
 * The page behind "Manage email preferences" and "Unsubscribe" in an email.
 * It is public: the token in the link is the key, so no sign-in is needed.
 */
export function PublicEmailPreferences({ token, unsubscribe }: Props) {
  const [prefs, setPrefs] = useState<EmailPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const endpoint = `/email-preferences/${encodeURIComponent(token)}`;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        if (unsubscribe === 'digest') {
          const res = await apiRequest<EmailPreferences & { message: string }>(
            `${endpoint}/unsubscribe`,
            { method: 'POST', body: JSON.stringify({ list: 'digest' }) },
          );
          if (cancelled) return;
          setPrefs(res);
          setNotice(res.message);
        } else {
          const res = await apiRequest<EmailPreferences>(endpoint);
          if (cancelled) return;
          setPrefs(res);
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'This link could not be opened.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [endpoint, unsubscribe]);

  const save = async (key: 'emailCommunityActivity' | 'emailWeeklyDigest', value: boolean) => {
    if (!prefs || saving) return;
    const previous = prefs;
    const patch =
      key === 'emailCommunityActivity'
        ? { emailCommunityActivity: value }
        : { emailWeeklyDigest: value };
    setPrefs({ ...prefs, ...patch });
    setSaving(true);
    setNotice(null);
    setSaveError(null);
    try {
      const res = await apiRequest<EmailPreferences>(endpoint, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setPrefs(res);
      setNotice(value ? 'Saved. You will get these emails.' : 'Saved. These emails are off.');
    } catch (err: any) {
      setPrefs(previous);
      setSaveError(err?.message || 'Could not save your choice. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = (on: boolean, key: 'emailCommunityActivity' | 'emailWeeklyDigest', label: string) => (
    <button
      type="button"
      onClick={() => save(key, !on)}
      disabled={saving}
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 disabled:opacity-60 ${
        on ? 'bg-[#6D2AA1]' : 'bg-stone-300'
      }`}
    >
      <div
        className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
          on ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-[#EBE5DF]">
        <div className="text-center pt-2 pb-5">
          <BrandLogo variant="auth" />
        </div>

        {loading && (
          <p className="text-sm text-stone-500 text-center py-6">Checking your choices…</p>
        )}

        {!loading && error && (
          <div className="text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#FFF0F7] text-[#FE6CC5] flex items-center justify-center mx-auto">
              <MailCheck className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-[#2C2623]">This link didn&apos;t work</h1>
            <p className="text-sm text-stone-600 leading-relaxed">{error}</p>
            <p className="text-xs text-stone-400">
              Open a newer email from Ease &amp; Bloom, or sign in and manage email in Settings.
            </p>
            <Link
              href="/settings"
              className="block w-full py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
            >
              Open Settings
            </Link>
          </div>
        )}

        {!loading && !error && prefs && (
          <>
            <h1 className="text-lg font-bold text-[#2C2623] text-center">Email preferences</h1>
            <p className="text-sm text-stone-500 text-center pt-1 pb-5">
              Hi {prefs.displayName}. Choose what Ease &amp; Bloom emails you.
            </p>

            {notice && (
              <div className="mb-4 p-3 rounded-2xl bg-[#FFF0F7] border border-[#FCE7F3] text-xs text-[#5B103F]">
                {notice}
              </div>
            )}

            {saveError && (
              <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {saveError}
              </div>
            )}

            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#2C2623]">Account and safety email</p>
                  <p className="text-[11px] text-stone-500">
                    Password resets, sign-in alerts, suspension and content-removal notices.
                  </p>
                </div>
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#6B8E78] bg-[#EEF4EF] px-2 py-1 rounded-full shrink-0">
                  <ShieldCheck className="w-3 h-3" /> Always on
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Community activity</p>
                  <p className="text-[11px] text-stone-500">
                    Likes, replies, hugs and new followers, bundled into one gentle email.
                  </p>
                </div>
                {toggle(prefs.emailCommunityActivity, 'emailCommunityActivity', 'Community activity emails')}
              </div>

              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Weekly digest</p>
                  <p className="text-[11px] text-stone-500">
                    A short look back at the week in the sanctuary, every Monday.
                  </p>
                </div>
                {toggle(prefs.emailWeeklyDigest, 'emailWeeklyDigest', 'Weekly digest email')}
              </div>
            </div>

            <p className="text-[11px] text-stone-400 pt-6 text-center">
              These choices are saved to your account. You can close this page.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
