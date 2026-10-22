'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Sparkles, Heart, Shield, Check } from 'lucide-react';

export default function GuidelinesPage() {
  const principles = [
    {
      title: 'Hold Space with Empathy',
      desc: 'When a sister shares a vulnerable struggle with infertility, grief, or mental health, offer warmth and presence. A simple "Send Hugs 🤗" or kind listening ear goes further than unsolicited critique.',
      emoji: '🌸',
    },
    {
      title: 'Responsible Health Discussions',
      desc: 'Celebrate personal wellness rituals while keeping health facts accurate. If sharing health claims, attach reputable clinical citations or welcome Community Notes context.',
      emoji: '🌿',
    },
    {
      title: 'Honor the Anonymous Mask',
      desc: 'Never attempt to unmask, speculate on, or expose an anonymous sister. Psychological safety is the foundational pillar of our sanctuary.',
      emoji: '🎭',
    },
    {
      title: 'Use Content Warnings Gently',
      desc: 'When discussing sensitive topics such as pregnancy loss, grief, or eating disorders, apply a gentle Content Warning tag (CW) so sisters can choose if they are in the headspace to read.',
      emoji: '⚠️',
    },
    {
      title: 'Zero Tolerance for Predators & Harassment',
      desc: 'Any targeted cruelty, bullying, predatory messaging, or unsolicited commercial promotion results in immediate removal.',
      emoji: '🛡️',
    },
  ];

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
          <div className="inline-flex items-center space-x-1 text-xs font-semibold text-[#5B103F] bg-rose-50 px-2.5 py-1 rounded-full mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#FE6CC5]" />
            <span>The Sisterhood Agreement</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#5B103F] tracking-tight">
            Community Guidelines
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            How we nurture, protect, and care for one another in Ease & Bloom.
          </p>
        </div>

        <div className="space-y-4">
          {principles.map((p, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-[#FAF7F5] border border-[#EBE5DF] space-y-1.5"
            >
              <div className="flex items-center space-x-2">
                <span className="text-lg">{p.emoji}</span>
                <h3 className="font-serif text-sm font-bold text-[#2C2623]">{p.title}</h3>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed pl-7">{p.desc}</p>
            </div>
          ))}
        </div>

        <div className="pt-6 border-t border-[#EBE5DF] text-center text-xs text-stone-400">
          Thank you for making Ease & Bloom a safe sanctuary for every woman. 💛
        </div>
      </div>
    </div>
  );
}
