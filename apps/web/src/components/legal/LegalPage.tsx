import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

/** The date both documents were last updated. Change it (and TERMS_VERSION in the API) when the text changes. */
export const LEGAL_LAST_UPDATED = '10 November 2026';

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FAF7F5] py-6 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto bg-white rounded-3xl p-6 sm:p-10 shadow-sm border border-[#EBE5DF] space-y-6">
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-stone-500 hover:text-[#5B103F] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Ease &amp; Bloom</span>
        </Link>

        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#5B103F] tracking-tight">{title}</h1>
          <p className="text-xs text-stone-400 mt-1">Last updated {LEGAL_LAST_UPDATED}</p>
          <div className="flex gap-3 pt-3 text-xs font-semibold">
            <Link href="/terms" className="text-[#E0399B] hover:underline">Terms of Service</Link>
            <span className="text-stone-300">·</span>
            <Link href="/privacy" className="text-[#E0399B] hover:underline">Privacy Policy</Link>
          </div>
        </div>

        <div className="text-sm text-stone-700 leading-relaxed divide-y divide-stone-100">{children}</div>

        <div className="pt-6 border-t border-[#EBE5DF] text-center space-y-1">
          <p className="text-xs text-stone-500">
            Questions? Email us at{' '}
            <a href="mailto:hello@easeandbloom.org" className="text-[#FE6CC5] underline hover:text-[#E02885]">
              hello@easeandbloom.org
            </a>
          </p>
          <p className="text-[11px] text-stone-400">&copy; 2026 Ease &amp; Bloom.</p>
        </div>
      </div>
    </div>
  );
}

export function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={`section-${n}`} className="py-5 first:pt-0 space-y-2.5 scroll-mt-4">
      <h2 className="font-bold text-base text-[#2C2623]">
        {n}. {title}
      </h2>
      {children}
    </section>
  );
}

/** A bold lead-in followed by text, e.g. the Code of Conduct rules */
export function Rule({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <p>
      <b className="text-[#2C2623]">{title}</b> {children}
    </p>
  );
}

export const Email = () => (
  <a href="mailto:hello@easeandbloom.org" className="text-[#E0399B] underline">
    hello@easeandbloom.org
  </a>
);
