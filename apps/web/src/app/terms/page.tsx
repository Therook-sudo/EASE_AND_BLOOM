'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F5] py-6 px-4 sm:px-6">
      <div className="max-w-xl mx-auto bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-[#EBE5DF] space-y-6">
        {/* Navigation */}
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-stone-500 hover:text-[#5B103F] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Terms of Service</span>
        </Link>

        <div>
          <h1 className="font-serif text-2xl font-bold text-[#5B103F] tracking-tight">
            Terms of Service
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Last updated October 2026
          </p>
        </div>

        {/* The short version */}
        <div className="p-4 rounded-2xl bg-[#FFF0F7] border border-[#FDE1EF]">
          <h2 className="text-xs font-bold text-[#FE6CC5] uppercase tracking-wider mb-1">
            The short version
          </h2>
          <p className="text-xs text-stone-700 leading-relaxed">
            Ease &amp; Bloom is a space for women aged 18 and over. Be kind, be honest, and keep each other safe. You own what you post. We never show ads or sell your data.
          </p>
        </div>

        {/* Sections */}
        <div className="space-y-5 text-xs sm:text-sm text-stone-700 leading-relaxed divide-y divide-stone-100">
          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">1. Who can join</h3>
            <p className="text-stone-600">
              Ease &amp; Bloom is built for women. To join, you must be at least 18 years old and be a woman. We may ask you to verify your account, and we may close accounts that do not meet these rules.
            </p>
          </section>

          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">2. Your account</h3>
            <p className="text-stone-600">
              Keep your password safe and give us true information. One person, one account. If someone else gets into your account, tell us at hello@easeandbloom.org right away.
            </p>
          </section>

          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">3. Community promise</h3>
            <p className="text-stone-600">
              No harassment, bullying, threats or shaming. No hate speech. No sharing private information or private messages without permission. No sexual content without consent. No spam, scams or illegal content. The full rules are in our Community Guidelines.
            </p>
          </section>

          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">4. Your content</h3>
            <p className="text-stone-600">
              You own what you post. You give us permission to host and show it inside the app so Ease &amp; Bloom can work. This ends when you delete it or your account.
            </p>
          </section>

          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">5. Reporting and moderation</h3>
            <p className="text-stone-600">
              You can report any post, message or account. We review every report and may remove content or suspend accounts. If we act on your content, we will tell you why and how to appeal.
            </p>
          </section>

          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">6. No ads, no algorithm games</h3>
            <p className="text-stone-600">
              We do not show ads and we do not sell your data. Your feed is shaped by who you follow, not by hidden rules built to keep you scrolling.
            </p>
          </section>

          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">7. Leaving Ease &amp; Bloom</h3>
            <p className="text-stone-600">
              You can delete your account any time in Settings. We may close accounts that seriously or repeatedly break these Terms.
            </p>
          </section>

          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">8. The legal bits</h3>
            <p className="text-stone-600">
              We provide the app as it is and cannot promise it will always work perfectly. Posts are members' own views, not medical, legal or financial advice. These Terms follow Nigerian law, and nothing here limits your rights as a consumer where you live.
            </p>
          </section>

          <section className="pt-3 space-y-1.5">
            <h3 className="font-bold text-stone-900">9. Changes</h3>
            <p className="text-stone-600">
              If we make an important change, we will tell you at least 30 days before it takes effect.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="pt-6 border-t border-stone-100 text-center text-xs text-stone-400 space-y-1">
          <p>Questions? Email us at <a href="mailto:hello@easeandbloom.org" className="text-[#FE6CC5] underline">hello@easeandbloom.org</a></p>
          <p>&copy; 2026 Ease &amp; Bloom. No ads. No algorithm games.</p>
        </div>
      </div>
    </div>
  );
}
