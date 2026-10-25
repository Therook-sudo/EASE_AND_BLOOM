'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F5] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-[#EBE5DF] space-y-6">
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#5B103F] hover:text-[#FE6CC5] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Privacy Policy</span>
        </Link>

        <div>
          <h1 className="font-serif text-2xl font-bold text-[#2C2623]">
            Privacy Policy
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Last updated October 2026
          </p>
        </div>

        {/* Short Version Pink Card */}
        <div className="bg-[#FFF0F7] rounded-2xl p-4 sm:p-5 border border-[#FCE7F3] space-y-1.5">
          <h2 className="text-xs font-bold text-[#5B103F] uppercase tracking-wider">
            The short version
          </h2>
          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            We collect only what we need to run Ease &amp; Bloom and keep it safe. We never sell your data or share it with advertisers. You can see, download or delete your data any time.
          </p>
        </div>

        <div className="space-y-6 text-xs sm:text-sm text-stone-700 leading-relaxed divide-y divide-[#F0ECE7]">
          <section className="pt-4 first:pt-0 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              1. What we collect
            </h2>
            <p>
              Your name, username, email and password (stored encrypted). Your profile, posts, replies, likes, follows and messages. Private notes and check-ins only you can see. Reports you make or receive. Basic device data like app version and crash logs.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              2. Why we use it
            </h2>
            <p>
              To run your account and deliver your posts and messages. To keep the community safe and stop spam and abuse. To fix bugs and improve the app. To send service emails, and news only if you say yes.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              3. Who can see your content
            </h2>
            <p>
              Other members can see your profile and posts, based on your settings. Direct messages are only for the people in the chat. Our moderators may review reported content to keep people safe.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              4. Who we share data with
            </h2>
            <p>
              Only trusted providers who help us run the app, Google or Apple if you sign in with them, and authorities when the law requires it. Never advertisers. Never sold.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              5. How long we keep it
            </h2>
            <p>
              Your account data stays until you delete your account. Posts and messages are removed when you delete them. Private notes and check-ins are deleted after 60 days when auto-delete is on. Device logs are kept for up to 90 days.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              6. Your rights
            </h2>
            <p>
              You can see, correct, download or delete your data, object to how we use it, and take back your consent at any time. Most of this is in Settings. You can also complain to the Nigeria Data Protection Commission, or to the data protection authority in your EU country.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              7. Keeping your data safe
            </h2>
            <p>
              We use encryption and strict access controls. If a breach ever affects you, we will tell you.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              8. Age limit
            </h2>
            <p>
              Ease &amp; Bloom is for people aged 18 and over. If we learn someone younger has an account, we will close it and delete their data.
            </p>
          </section>
        </div>

        <div className="pt-6 border-t border-[#EBE5DF] text-center space-y-1">
          <p className="text-xs text-stone-500">
            Questions about your privacy? Email us at{' '}
            <a href="mailto:hello@easeandbloom.org" className="text-[#FE6CC5] underline hover:text-[#E02885]">
              hello@easeandbloom.org
            </a>
          </p>
          <p className="text-[11px] text-stone-400">
            &copy; 2026 Ease &amp; Bloom. No ads. No algorithm games.
          </p>
        </div>
      </div>
    </div>
  );
}
