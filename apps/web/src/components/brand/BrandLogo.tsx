'use client';

import React from 'react';
import Link from 'next/link';

export interface BrandLogoProps {
  variant?: 'full' | 'compact' | 'icon' | 'auth';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  href?: string;
}

export function BrandLogo({
  variant = 'full',
  size = 'md',
  className = '',
  href = '/',
}: BrandLogoProps) {
  const isAuth = variant === 'auth' || size === 'lg';
  const isSmall = size === 'sm';

  const content = (
    <div className={`flex items-center gap-2.5 ${isAuth ? 'flex-col text-center justify-center' : ''} ${className}`}>
      {/* Flower Emblem */}
      <img
        src="/logo/logo-flower.svg"
        alt="Ease & Bloom"
        className={
          isAuth
            ? 'w-16 h-16 object-contain mb-1'
            : isSmall
            ? 'w-7 h-7 object-contain'
            : 'w-8 h-8 object-contain'
        }
      />

      {variant !== 'icon' && (
        <div className={`flex flex-col ${isAuth ? 'items-center' : ''}`}>
          <div className="flex items-baseline gap-1 font-serif font-bold text-stone-900 tracking-tight leading-none">
            <span className={`${isAuth ? 'text-2xl' : isSmall ? 'text-base' : 'text-lg'} text-[#FE6CC5]`}>
              Ease
            </span>
            <span className="text-xs font-sans font-light text-[#6D2AA1]">&amp;</span>
            <span className={`${isAuth ? 'text-2xl' : isSmall ? 'text-base' : 'text-lg'} text-[#FE6CC5]`}>
              Bloom
            </span>
          </div>
          <span className="text-[8px] sm:text-[9px] font-sans font-bold tracking-[0.16em] uppercase text-[#6D2AA1] mt-0.5">
            YOUR PERIOD BESTIE
          </span>
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="inline-block group transition-transform hover:scale-[1.02]">
        {content}
      </Link>
    );
  }

  return content;
}

export default BrandLogo;
