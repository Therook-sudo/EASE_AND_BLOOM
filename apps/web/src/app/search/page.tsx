'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Search as SearchIcon, UserPlus } from 'lucide-react';
import { AppSidebar } from '../../components/layout/AppSidebar';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { SuggestedSisters } from '../../components/dms/SuggestedSisters';
import AuthModal from '../../components/auth/AuthModal';
import { useAuthStore } from '../../lib/auth-store';

/**
 * Find sisters — search by display name or @username.
 * Results use the same connection states as messages, so she can follow,
 * accept a request, or open a chat straight from the list.
 */
export default function SearchPage() {
  const router = useRouter();
  const { isAuthenticated, openAuthModal } = useAuthStore();

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex justify-center">
      <AuthModal />
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-10">
        <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center space-x-3">
          <Link
            href="/"
            className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full hover:bg-stone-100 transition-colors lg:hidden"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="lg:hidden">
            <BrandLogo variant="header" />
          </div>
          <span className="hidden lg:flex items-center space-x-1.5 text-[#5B103F] font-serif text-sm font-bold">
            <SearchIcon className="w-4 h-4" />
            Find sisters
          </span>
        </header>

        <div className="px-5 pt-5 pb-4 border-b border-[#F0ECE7]">
          <h1 className="font-sans font-bold text-2xl text-[#1A1A1A] tracking-tight">
            Find your sisters
          </h1>
          <p className="pt-1 text-xs text-stone-500 leading-relaxed">
            Search by name or <span className="font-semibold text-[#5B103F]">@username</span>, then
            follow her. Once you&apos;re connected, you can message each other.
          </p>
        </div>

        <div className="px-4 py-4">
          {isAuthenticated ? (
            <SuggestedSisters
              onOpenChat={(sis) => router.push(`/messages?user=${sis.userId}`)}
            />
          ) : (
            <div className="py-14 px-6 text-center bg-[#FAF7F5] rounded-3xl border border-[#EBE5DF] space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5]">
                <UserPlus className="w-5 h-5" />
              </div>
              <h2 className="font-serif text-base font-bold text-[#2C2623]">
                Sign in to find sisters
              </h2>
              <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                Search by name or @username, follow each other, and start a conversation.
              </p>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="mt-1 px-5 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white font-semibold text-xs transition-colors shadow-sm"
              >
                Sign in
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
