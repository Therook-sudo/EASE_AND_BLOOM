'use client';

import React from 'react';

/**
 * The little hopping bunny shown wherever something is loading, so the wait
 * feels friendly instead of empty. Use `compact` inside small panels.
 */
export function BunnyLoader({
  label = 'Bunny is hopping over…',
  compact = false,
  className = '',
}: {
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center ${compact ? 'py-4' : 'py-12'} ${className}`}
    >
      <div className={`${compact ? 'text-2xl' : 'text-4xl'} animate-bunny-hop`} aria-hidden="true">
        🐰
      </div>
      <div className="mt-1 h-1 w-6 rounded-full bg-stone-200 animate-bunny-shadow" aria-hidden="true" />
      <p className={`${compact ? 'text-[11px]' : 'text-xs'} text-stone-400 mt-2`}>{label}</p>
    </div>
  );
}
