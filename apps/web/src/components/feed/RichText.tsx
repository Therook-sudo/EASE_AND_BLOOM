'use client';

import React from 'react';
import Link from 'next/link';

/**
 * Post text with @username mentions turned into profile links.
 * Keeps the original line breaks (whitespace-pre-line on the paragraph).
 */
const MENTION_PATTERN = /(^|[\s([{"'“”‘’.,;:!?])@([a-zA-Z0-9_]{2,30})\b/g;

interface Props {
  text: string;
  className?: string;
  onClick?: () => void;
}

export function RichText({ text, className, onClick }: Props) {
  const source = text || '';
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;

  MENTION_PATTERN.lastIndex = 0;
  while ((match = MENTION_PATTERN.exec(source)) !== null) {
    const atIndex = match.index + match[1].length;
    if (atIndex > lastIndex) {
      nodes.push(<React.Fragment key={`text-${key++}`}>{source.slice(lastIndex, atIndex)}</React.Fragment>);
    }
    const username = match[2];
    nodes.push(
      <Link
        key={`mention-${key++}`}
        href={`/u/${username.toLowerCase()}`}
        onClick={(e) => e.stopPropagation()}
        className="font-semibold text-[#C2187A] hover:underline"
      >
        @{username}
      </Link>,
    );
    lastIndex = atIndex + username.length + 1;
  }
  if (lastIndex < source.length) {
    nodes.push(<React.Fragment key={`text-${key++}`}>{source.slice(lastIndex)}</React.Fragment>);
  }

  return (
    <p className={className} onClick={onClick}>
      {nodes.length > 0 ? nodes : source}
    </p>
  );
}
