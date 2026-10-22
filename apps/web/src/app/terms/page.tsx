'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Shield, Check } from 'lucide-react';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F5] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-10 shadow-sm border border-[#EBE5DF] space-y-6">
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-stone-500 hover:text-[#5B103F] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Sanctuary</span>
        </Link>

        <div className="border-b border-[#EBE5DF] pb-5">
          <div className="inline-flex items-center space-x-1 text-xs font-semibold text-[#FE6CC5] bg-rose-50 px-2.5 py-1 rounded-full mb-2">
            <span>🌸 Terms of Sisterhood</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#5B103F] tracking-tight">
            Terms of Service
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Last updated: October 2026 · Ease & Bloom Sanctuary
          </p>
        </div>

        <div className="space-y-5 text-xs sm:text-sm text-stone-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623]">
              1. Our Sanctuary Purpose
            </h2>
            <p>
              Ease & Bloom is an intentional, women-only community sanctuary created for sharing mental, physical, and holistic wellness experiences. By entering and using Ease & Bloom, you agree to treat every sister with respect, compassion, and kindness.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623]">
              2. Eligibility & Verification
            </h2>
            <p>
              To maintain a safe and comfortable space for women, new accounts participate in our brief 3-question verification quiz. You agree to provide accurate information and maintain the security of your account credentials.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623]">
              3. Medical & Health Disclaimer
            </h2>
            <p className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200/80 text-amber-900 text-xs">
              <strong>Important Notice:</strong> Discussions, shared rituals, and Community Notes on Ease & Bloom are for informational and peer-support purposes only. They do not constitute formal medical diagnoses, clinical prescriptions, or healthcare treatment. Always consult a qualified medical professional for health concerns.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623]">
              4. Community Notes & Civic Review
            </h2>
            <p>
              Members may propose or review Community Context notes on wellness claims. By participating, you agree to cite credible, verified medical sources and maintain a gentle, objective tone.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623]">
              5. Respect & Zero Harassment Policy
            </h2>
            <p>
              Harassment, predatory outreach, solicitation, and hate speech are strictly prohibited. Violations will result in immediate content removal and permanent account suspension.
            </p>
          </section>
        </div>

        <div className="pt-6 border-t border-[#EBE5DF] text-center text-xs text-stone-400">
          Ease & Bloom · Designed with love for our sisterhood.
        </div>
      </div>
    </div>
  );
}
