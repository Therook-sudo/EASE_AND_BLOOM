'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Shield, Lock, Clock, Heart } from 'lucide-react';

export default function PrivacyPage() {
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
          <div className="inline-flex items-center space-x-1 text-xs font-semibold text-[#6B8E78] bg-emerald-50 px-2.5 py-1 rounded-full mb-2">
            <Shield className="w-3.5 h-3.5 text-[#6B8E78]" />
            <span>Encrypted & Protected</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#5B103F] tracking-tight">
            Privacy Policy & Data Sanctuary
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Last updated: October 2026 · Ease & Bloom Community
          </p>
        </div>

        <div className="space-y-5 text-xs sm:text-sm text-stone-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623] flex items-center space-x-2">
              <Lock className="w-4 h-4 text-[#FE6CC5]" />
              <span>1. 60-Day Auto-Pruned & Encrypted Crisis Logs</span>
            </h2>
            <p>
              When high-distress crisis language is detected, our system initiates compassionate support while keeping your post visible. Emergency incident logs are encrypted using <strong>AES-256 field-level encryption</strong>, restricted solely to the Crisis Lead, and <strong>permanently auto-pruned after 60 days</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623] flex items-center space-x-2">
              <span>🎭</span>
              <span>2. Real Anonymous Mode</span>
            </h2>
            <p>
              When you post with the Anonymous toggle activated, your name, username, and user ID are permanently masked at the API response layer. Other members see only a randomized pastel avatar and "Anonymous Sister".
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623] flex items-center space-x-2">
              <Shield className="w-4 h-4 text-[#6B8E78]" />
              <span>3. Mutual-Follow Direct Message Gate</span>
            </h2>
            <p>
              To protect sisters from unsolicited or predatory direct messages, direct messaging is gated by mutual follow status by default. Non-mutual members cannot open a private chat with you unless you explicitly update your privacy settings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-base font-bold text-[#2C2623] flex items-center space-x-2">
              <Clock className="w-4 h-4 text-[#C87D65]" />
              <span>4. Quiet Hours & Notification Rest</span>
            </h2>
            <p>
              We believe notifications should never interrupt your sleep or peace of mind. Non-critical social notifications are automatically held during default quiet hours (10:00 PM – 8:00 AM) and delivered gently the following morning.
            </p>
          </section>
        </div>

        <div className="pt-6 border-t border-[#EBE5DF] text-center text-xs text-stone-400">
          Your privacy is our sacred trust. Questions? Contact the founder at sanctuary@easeandbloom.org.
        </div>
      </div>
    </div>
  );
}
