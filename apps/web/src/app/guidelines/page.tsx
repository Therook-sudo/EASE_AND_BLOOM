'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function GuidelinesPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F5] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-[#EBE5DF] space-y-6">
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#5B103F] hover:text-[#FE6CC5] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Community Guidelines</span>
        </Link>

        <div>
          <h1 className="font-serif text-2xl font-bold text-[#2C2623]">
            Community Guidelines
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
            Ease &amp; Bloom is a space where women can show up as they are and share the real stuff. Be kind, be honest, and keep each other safe.
          </p>
        </div>

        <div className="space-y-6 text-xs sm:text-sm text-stone-700 leading-relaxed divide-y divide-[#F0ECE7]">
          <section className="pt-4 first:pt-0 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              1. Be kind
            </h2>
            <p>
              Disagree if you need to, but never with cruelty. No bullying, shaming, threats or name-calling.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              2. Be honest
            </h2>
            <p>
              Be yourself, with one account that is really you. Don&apos;t spread information you know is false.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              3. Respect privacy
            </h2>
            <p>
              What&apos;s shared here stays here. Don&apos;t screenshot or share someone&apos;s posts or messages outside the app, and never post someone&apos;s personal details.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              4. Welcome every woman
            </h2>
            <p>
              No hate or put-downs based on race, religion, body, age, disability, sexuality or where someone comes from.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              5. Keep it real, not for sale
            </h2>
            <p>
              No spam, scams, fake giveaways or selling in comments and messages.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              When sharing something heavy
            </h2>
            <p>
              Add a content warning to posts about grief, loss, abuse, eating disorders or anything that could hurt to read. If you&apos;re worried about someone, report the post so our team can reach out. Members share their own experiences, not professional advice.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              What&apos;s never allowed
            </h2>
            <p>
              Sexual content without consent, anything involving minors, encouraging self-harm, threats of violence, and anything illegal. We remove it right away and may close the account.
            </p>
          </section>

          <section className="pt-4 space-y-1.5">
            <h2 className="font-bold text-sm text-[#2C2623]">
              If something feels wrong
            </h2>
            <p>
              Tap the three dots on any post, comment, message or profile and choose Report. You can also block or mute anyone, and they won&apos;t be told. If we act on a report, we&apos;ll tell the member why and how to appeal.
            </p>
          </section>
        </div>

        <div className="pt-6 border-t border-[#EBE5DF] text-center space-y-1">
          <p className="text-xs text-stone-500">
            Questions? Email us at{' '}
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
