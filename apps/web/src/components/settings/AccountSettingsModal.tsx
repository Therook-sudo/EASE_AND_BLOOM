'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Bell,
  Check,
  Shield,
  Heart,
  HelpCircle,
  Smartphone,
  ShieldCheck
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { useAuthStore } from '../../lib/auth-store';
import { PushNotificationsRow } from './PushNotificationsRow';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { isInstalled, showInstallInstructions } from '../pwa/InstallAppPrompt';
import { AccountRow, DeleteAccountSheet } from './AccountSettings';
import { BlockedAccountsRow } from './BlockedAccounts';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignOut?: () => void;
}

export function AccountSettingsModal({
  isOpen,
  onClose,
  onSignOut
}: AccountSettingsModalProps) {
  // Quiet hours are saved on her profile (10pm to 8am, Lagos time). Phone
  // notifications are held during them.
  const quietStart = useAuthStore((s) => s.user?.profile?.quietHoursStart);
  const quietEnd = useAuthStore((s) => s.user?.profile?.quietHoursEnd);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const quietHours = Boolean(quietStart && quietEnd);
  const [savingQuietHours, setSavingQuietHours] = useState(false);
  const toggleQuietHours = async () => {
    if (savingQuietHours) return;
    const previous = { quietHoursStart: quietStart ?? null, quietHoursEnd: quietEnd ?? null };
    const next = quietHours
      ? { quietHoursStart: null, quietHoursEnd: null }
      : { quietHoursStart: '22:00', quietHoursEnd: '08:00' };
    setSavingQuietHours(true);
    updateProfile(next); // show the change straight away
    try {
      await apiRequest('/users/profile/me', { method: 'PATCH', body: JSON.stringify(next) });
    } catch (err: any) {
      updateProfile(previous);
      toast(err?.message || 'Could not save quiet hours. Please try again.', 'error');
    } finally {
      setSavingQuietHours(false);
    }
  };
  // Email choices are saved on her account, so they follow her to another device.
  const emailCommunityActivity = useAuthStore((s) => s.user?.emailCommunityActivity ?? true);
  const emailWeeklyDigest = useAuthStore((s) => s.user?.emailWeeklyDigest ?? true);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const updateUser = useAuthStore((s) => s.updateUser);
  const [savingEmail, setSavingEmail] = useState(false);
  // Bumped by a local change, so an older in-flight load can't overwrite it.
  const emailLoadSeq = useRef(0);

  // Read the saved choices when the sheet opens, in case they changed elsewhere.
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    let cancelled = false;
    const seq = ++emailLoadSeq.current;
    apiRequest<any>('/users/profile/me')
      .then((me) => {
        if (cancelled || seq !== emailLoadSeq.current || !me?.user) return;
        updateUser({
          emailCommunityActivity: me.user.emailCommunityActivity,
          emailWeeklyDigest: me.user.emailWeeklyDigest,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthenticated, updateUser]);

  const saveEmailChoice = async (
    key: 'emailCommunityActivity' | 'emailWeeklyDigest',
    value: boolean,
  ) => {
    if (savingEmail) return;
    emailLoadSeq.current += 1; // ignore any load that started before this choice
    const previous = { emailCommunityActivity, emailWeeklyDigest };
    const patch =
      key === 'emailCommunityActivity'
        ? { emailCommunityActivity: value }
        : { emailWeeklyDigest: value };
    setSavingEmail(true);
    updateUser(patch); // show the change straight away
    try {
      await apiRequest('/users/profile/me', { method: 'PATCH', body: JSON.stringify(patch) });
      toast(value ? 'Saved. You will get these emails.' : 'Saved. These emails are off.', 'success');
    } catch (err: any) {
      updateUser(previous);
      toast(err?.message || 'Could not save your email choice. Please try again.', 'error');
    } finally {
      setSavingEmail(false);
    }
  };

  // Checked after load, so the server and phone agree on the first render
  const [installed, setInstalled] = useState(false);
  useEffect(() => setInstalled(isInstalled()), []);
  const [bundleAlerts, setBundleAlerts] = useState(true);
  const [soundsVibration, setSoundsVibration] = useState(true);

  const [messageAudience, setMessageAudience] = useState<'everyone' | 'mutuals'>('mutuals');
  const [showActivity, setShowActivity] = useState(true);
  const [postAnonymously, setPostAnonymously] = useState(true);

  const [showHelplines, setShowHelplines] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Staff get a way into the admin desk from here (the phone has no sidebar)
  const role = useAuthStore((s) => s.user?.role);
  const isStaff = role === 'MODERATOR' || role === 'CRISIS_LEAD' || role === 'SUPER_ADMIN';

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg min-h-screen sm:min-h-0 bg-[#FAF7F5] sm:rounded-3xl shadow-xl border border-[#EBE5DF] flex flex-col my-auto overflow-hidden">
        {/* Top App Header */}
        <div className="bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between sticky top-0 z-10">
          <BrandLogo size="sm" />
          <button
            type="button"
            className="p-2 text-stone-600 hover:text-[#5B103F] hover:bg-[#FAF7F5] rounded-full transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5 text-stone-700" />
          </button>
        </div>

        {/* Screen Title Bar */}
        <div className="bg-white px-4 py-3 border-b border-[#EBE5DF] flex items-center space-x-2">
          <button
            onClick={onClose}
            className="p-1 -ml-1 text-[#2C2623] hover:text-[#FE6CC5] transition-colors rounded-full"
            aria-label="Back"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="font-serif text-xl font-bold text-[#2C2623]">
            Account Settings
          </h1>
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-4 overflow-y-auto max-h-[calc(100vh-120px)] sm:max-h-[80vh]">
          {/* Account: one row that opens email and password */}
          <AccountRow />

          {/* Notifications Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#EBE5DF] space-y-4 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#2C2623]">Notifications</h2>
              <p className="text-xs text-stone-500">Choose when and how we reach you</p>
            </div>

            <div className="space-y-4 pt-1">
              {/* Alerts on this phone/computer, even when the app is closed */}
              <PushNotificationsRow />

              {/* Quiet hours */}
              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Quiet hours</p>
                  <p className="text-[11px] text-stone-500">
                    No phone alerts from 10pm to 8am. Everything waits in the app for the morning.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleQuietHours}
                  disabled={savingQuietHours}
                  role="switch"
                  aria-checked={quietHours}
                  aria-label="Quiet hours"
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 ${
                    quietHours ? 'bg-[#6D2AA1]' : 'bg-stone-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                      quietHours ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Bundle my alerts */}
              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Bundle my alerts</p>
                  <p className="text-[11px] text-stone-500">
                    Get your likes, replies and votes in one update every few hours, not one by one.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBundleAlerts(!bundleAlerts)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 ${
                    bundleAlerts ? 'bg-[#6D2AA1]' : 'bg-stone-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                      bundleAlerts ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Sounds and vibration */}
              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Sounds and vibration</p>
                  <p className="text-[11px] text-stone-500">
                    Choose your sounds and vibrations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSoundsVibration(!soundsVibration)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 ${
                    soundsVibration ? 'bg-[#6D2AA1]' : 'bg-stone-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                      soundsVibration ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Email notifications Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#EBE5DF] space-y-4 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#2C2623]">Email notifications</h2>
              <p className="text-xs text-stone-500">
                Choose what lands in your inbox. Account and safety email is always on.
              </p>
            </div>

            <div className="space-y-4 pt-1">
              {/* Always on */}
              <div className="flex items-start justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Account and safety email</p>
                  <p className="text-[11px] text-stone-500">
                    Password resets, sign-in alerts, suspension and content-removal notices.
                  </p>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#6B8E78] bg-[#EEF4EF] px-2 py-1 rounded-full shrink-0">
                  Always on
                </span>
              </div>

              {/* Community activity */}
              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Community activity</p>
                  <p className="text-[11px] text-stone-500">
                    Likes, replies, hugs and new followers, bundled into one gentle email.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => saveEmailChoice('emailCommunityActivity', !emailCommunityActivity)}
                  disabled={savingEmail}
                  role="switch"
                  aria-checked={emailCommunityActivity}
                  aria-label="Community activity emails"
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 disabled:opacity-60 ${
                    emailCommunityActivity ? 'bg-[#6D2AA1]' : 'bg-stone-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                      emailCommunityActivity ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Weekly digest */}
              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Weekly digest</p>
                  <p className="text-[11px] text-stone-500">
                    A short look back at the week in the sanctuary, every Monday.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => saveEmailChoice('emailWeeklyDigest', !emailWeeklyDigest)}
                  disabled={savingEmail}
                  role="switch"
                  aria-checked={emailWeeklyDigest}
                  aria-label="Weekly digest email"
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 disabled:opacity-60 ${
                    emailWeeklyDigest ? 'bg-[#6D2AA1]' : 'bg-stone-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                      emailWeeklyDigest ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Privacy Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#EBE5DF] space-y-4 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#2C2623]">Privacy</h2>
              <p className="text-xs text-stone-500">Decide who sees you and who can reach you</p>
            </div>

            <div className="space-y-4 pt-1">
              {/* Who can message you? */}
              <div className="space-y-2">
                <div>
                  <p className="text-xs font-semibold text-[#2C2623]">Who can message you?</p>
                  <p className="text-[11px] text-stone-500">Choose who can send you a message.</p>
                </div>
                <div className="bg-[#FAF7F5] p-1 rounded-xl flex border border-[#EBE5DF]">
                  <button
                    type="button"
                    onClick={() => setMessageAudience('everyone')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
                      messageAudience === 'everyone'
                        ? 'bg-white text-[#2C2623] shadow-sm font-semibold'
                        : 'text-stone-500 hover:text-[#2C2623]'
                    }`}
                  >
                    Everyone
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessageAudience('mutuals')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
                      messageAudience === 'mutuals'
                        ? 'bg-white text-[#2C2623] shadow-sm font-semibold'
                        : 'text-stone-500 hover:text-[#2C2623]'
                    }`}
                  >
                    Mutuals only
                  </button>
                </div>
              </div>

              {/* Show my activity to mutuals */}
              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Show my activity to mutuals</p>
                  <p className="text-[11px] text-stone-500">
                    Your mutuals can see when you send likes, or reply to posts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowActivity(!showActivity)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 ${
                    showActivity ? 'bg-[#6D2AA1]' : 'bg-stone-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                      showActivity ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Post anonymously on sensitive posts */}
              <div className="flex items-center justify-between">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-[#2C2623]">Post anonymously on sensitive posts</p>
                  <p className="text-[11px] text-stone-500">
                    We&apos;ll hide your name on any post with a content warning.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPostAnonymously(!postAnonymously)}
                  className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 ${
                    postAnonymously ? 'bg-[#6D2AA1]' : 'bg-stone-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                      postAnonymously ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Blocked and muted accounts */}
              <div className="pt-1 border-t border-[#F0ECE7]">
                <BlockedAccountsRow />
              </div>
            </div>
          </div>

          {/* Your data Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#EBE5DF] space-y-4 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#2C2623]">Your data</h2>
              <p className="text-xs text-stone-500">We keep only what we need, and not for long</p>
            </div>

            {/* Pink callout box */}
            <div className="bg-[#FFF0F7] rounded-xl p-3.5 border border-[#FCE7F3] space-y-1">
              <p className="text-xs font-bold text-[#5B103F]">
                Auto-delete after 60 days: On
              </p>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                Your private notes and check-ins are encrypted and deleted for good after 60 days.
              </p>
            </div>

            <div className="space-y-3 pt-1 divide-y divide-[#F0ECE7]">
              {/* Helplines and support */}
              <button
                type="button"
                onClick={() => setShowHelplines(!showHelplines)}
                className="w-full pt-3 first:pt-0 flex items-center justify-between text-left group"
              >
                <div>
                  <p className="text-xs font-semibold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
                    Helplines and support
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Free, private lines you can call or text right now
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
              </button>

              {showHelplines && (
                <div className="p-3 bg-[#FAF7F5] rounded-xl text-xs space-y-2 text-stone-700">
                  <p className="font-semibold text-[#5B103F]">24/7 Crisis &amp; Emotional Support:</p>
                  <ul className="space-y-1 list-disc list-inside text-[11px] text-stone-600">
                    <li>Nigeria Emergency / Mental Health Helpline: <strong>112</strong> / <strong>0800 800 2000</strong></li>
                    <li>Global Crisis Text Line: Text <strong>HOME</strong> to <strong>741741</strong></li>
                    <li>UK &amp; Ireland: Call <strong>111</strong> or text <strong>SHOUT</strong> to <strong>85258</strong></li>
                  </ul>
                </div>
              )}

            </div>
          </div>

          {/* Admin desk, staff only */}
          {isStaff && (
            <Link
              href="/admin"
              onClick={onClose}
              className="bg-white rounded-2xl p-5 border border-[#EBE5DF] shadow-sm flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#5B103F] shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
                    Admin desk
                  </p>
                  <p className="text-[11px] text-stone-500">Reports, Community Notes and member safety</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
            </Link>
          )}

          {/* App Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#EBE5DF] space-y-3 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#2C2623]">App</h2>
              <p className="text-xs text-stone-500">Keep Ease &amp; Bloom one tap away</p>
            </div>

            {installed ? (
              <div className="flex items-center gap-3 pt-1">
                <div className="w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] shrink-0">
                  <Check className="w-4 h-4" />
                </div>
                <p className="text-xs font-semibold text-[#2C2623]">Ease &amp; Bloom is on your home screen</p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => showInstallInstructions()}
                className="w-full pt-1 flex items-center justify-between text-left group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
                      Add to Home Screen
                    </p>
                    <p className="text-[11px] text-stone-500">Open it like an app on your iPhone or Android</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
              </button>
            )}
          </div>

          {/* About Card */}
          <div className="bg-white rounded-2xl p-5 border border-[#EBE5DF] space-y-3 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-[#2C2623]">About</h2>
              <p className="text-xs text-stone-500">The rules and promises that keep this space safe</p>
            </div>

            <div className="divide-y divide-[#F0ECE7] pt-1">
              <Link
                href="/terms"
                onClick={onClose}
                className="w-full py-3 first:pt-1 flex items-center justify-between text-left group block"
              >
                <div>
                  <p className="text-xs font-semibold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
                    Terms of Service
                  </p>
                  <p className="text-[11px] text-stone-500">
                    The agreement between you and Ease &amp; Bloom
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
              </Link>

              <Link
                href="/privacy"
                onClick={onClose}
                className="w-full py-3 flex items-center justify-between text-left group block"
              >
                <div>
                  <p className="text-xs font-semibold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
                    Privacy Policy
                  </p>
                  <p className="text-[11px] text-stone-500">
                    How we collect, use and protect your data
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
              </Link>

              <Link
                href="/guidelines"
                onClick={onClose}
                className="w-full py-3 flex items-center justify-between text-left group block"
              >
                <div>
                  <p className="text-xs font-semibold text-[#2C2623] group-hover:text-[#FE6CC5] transition-colors">
                    Community Guidelines
                  </p>
                  <p className="text-[11px] text-stone-500">
                    How we keep this space kind, honest and safe
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#FE6CC5] transition-colors shrink-0" />
              </Link>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 pb-6 text-center space-y-3">
            <button
              type="button"
              onClick={() => {
                onSignOut?.();
                onClose();
              }}
              className="text-xs font-semibold text-[#FE6CC5] hover:text-[#E02885] transition-colors"
            >
              Sign out
            </button>

            <div>
              <p className="text-xs text-stone-500">
                Need to step away?{' '}
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="underline text-stone-700 hover:text-rose-600 font-medium"
                >
                  Delete my account
                </button>
              </p>
            </div>

            {confirmDelete && <DeleteAccountSheet onClose={() => setConfirmDelete(false)} />}

            <p className="text-[11px] text-stone-400">
              Ease &amp; Bloom v2.4 · No ads · Your data stays encrypted
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
