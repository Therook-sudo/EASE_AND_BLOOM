'use client';

import React from 'react';
import Link from 'next/link';

export interface BrandLogoProps {
  variant?: 'header' | 'compact' | 'auth' | 'full' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  href?: string;
}

export function BrandLogo({
  variant = 'header',
  size = 'md',
  className = '',
  href = '/',
}: BrandLogoProps) {
  // 1. Auth variant (Used strictly on Sign In and Sign Up)
  if (variant === 'auth' || size === 'lg') {
    const authContent = (
      <div className={`flex flex-col items-center text-center justify-center ${className}`}>
        <img
          src="/logo/logo-flower.svg"
          alt="Ease & Bloom"
          className="w-14 h-14 sm:w-16 sm:h-16 object-contain mb-2 filter drop-shadow-sm"
        />
        <div className="flex items-baseline space-x-1 font-serif font-black text-2xl tracking-tight leading-none">
          <span className="text-[#FE6CC5]">Ease</span>
          <span className="text-sm font-sans font-semibold text-[#6D2AA1]">&amp;</span>
          <span className="text-[#FE6CC5]">Bloom</span>
        </div>
        <span className="text-[9px] font-sans font-bold tracking-[0.2em] uppercase text-[#6D2AA1] mt-1">
          YOUR PERIOD BESTIE
        </span>
      </div>
    );

    if (href) {
      return (
        <Link href={href} className="inline-block group transition-transform hover:scale-[1.02]">
          {authContent}
        </Link>
      );
    }
    return authContent;
  }

  // 2. Icon only
  if (variant === 'icon') {
    const iconContent = (
      <img
        src="/logo/logo-flower.svg"
        alt="Ease & Bloom"
        className="w-8 h-8 object-contain"
      />
    );
    if (href) {
      return <Link href={href}>{iconContent}</Link>;
    }
    return iconContent;
  }

  // 3. Header / Feed variant (Default: Stacked 2-line logo matching Figma verbatim, NO subtitle)
  const headerContent = (
    <div className={`flex items-center space-x-2 ${className}`}>
      {/* Flower Emblem */}
      <img
        src="/logo/logo-flower.svg"
        alt="Ease & Bloom"
        className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
      />

      {/* Stacked 2-Line Text: 'Ease &' over 'Bloom' */}
      <div className="flex flex-col justify-center leading-[0.88] select-none">
        <div className="flex items-baseline space-x-0.5">
          <span className="font-serif font-black text-[17px] sm:text-[18px] text-[#FE6CC5] tracking-tight">
            Ease
          </span>
          <span className="font-sans font-bold text-[12px] sm:text-[13px] text-[#6D2AA1] translate-y-[-1px]">
            &amp;
          </span>
        </div>
        <span className="font-serif font-black text-[17px] sm:text-[18px] text-[#FE6CC5] tracking-tight">
          Bloom
        </span>
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="inline-block group transition-transform hover:scale-[1.02]">
        {headerContent}
      </Link>
    );
  }

  return headerContent;
}

export default BrandLogo;
