'use client';

import React from 'react';
import Link from 'next/link';

/**
 * Post, reply and message text with web links and @username mentions turned
 * into links. Keeps the original line breaks (pass whitespace-pre-line or
 * whitespace-pre-wrap in className).
 *
 * Long links wrap instead of stretching the post: an unbroken URL used to push
 * past the edge of the card and widen the whole page, which made the feed
 * wobble sideways on phones.
 */
const MENTION_PATTERN = /(^|[\s([{"'“”‘’.,;:!?])@([a-zA-Z0-9_]{2,30})\b/g;
/** http(s) links, and bare www. addresses */
const URL_PATTERN = /\bhttps?:\/\/[^\s<>"'`]+|\bwww\.[a-z0-9-]+\.[^\s<>"'`]+/gi;
/** Punctuation that usually ends the sentence, not the link */
const TRAILING = /[.,;:!?'"’”]+$/;

interface Props {
  text: string;
  className?: string;
  /** Extra classes for links, e.g. white links on a pink message bubble */
  linkClassName?: string;
  onClick?: () => void;
  as?: 'p' | 'span';
  /** Extra inline styles, e.g. the line clamp used by "Show more" */
  style?: React.CSSProperties;
}

/** Split off trailing punctuation, and a closing bracket that isn't part of the link. */
function trimUrl(raw: string): { url: string; rest: string } {
  let url = raw;
  let rest = '';
  const punct = url.match(TRAILING);
  if (punct) {
    rest = punct[0] + rest;
    url = url.slice(0, -punct[0].length);
  }
  for (const [open, close] of [['(', ')'], ['[', ']']] as const) {
    while (url.endsWith(close) && url.split(open).length < url.split(close).length) {
      rest = close + rest;
      url = url.slice(0, -1);
    }
  }
  return { url, rest };
}

function renderMentions(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  MENTION_PATTERN.lastIndex = 0;
  while ((match = MENTION_PATTERN.exec(text)) !== null) {
    const atIndex = match.index + match[1].length;
    if (atIndex > lastIndex) nodes.push(text.slice(lastIndex, atIndex));
    const username = match[2];
    nodes.push(
      <Link
        key={`${keyPrefix}-m${key++}`}
        href={`/u/${username.toLowerCase()}`}
        onClick={(e) => e.stopPropagation()}
        className="font-semibold text-[#C2187A] hover:underline"
      >
        @{username}
      </Link>,
    );
    lastIndex = atIndex + username.length + 1;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

export const RichText = React.forwardRef<HTMLElement, Props>(function RichText(
  { text, className = '', linkClassName, onClick, as = 'p', style },
  ref,
) {
  const source = text || '';
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;

  URL_PATTERN.lastIndex = 0;
  while ((match = URL_PATTERN.exec(source)) !== null) {
    const { url, rest } = trimUrl(match[0]);
    if (!url) continue;
    if (match.index > lastIndex) {
      nodes.push(...renderMentions(source.slice(lastIndex, match.index), `t${key++}`));
    }
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    nodes.push(
      <a
        key={`u${key++}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        onClick={(e) => e.stopPropagation()}
        className={linkClassName ?? 'text-[#C2187A] underline underline-offset-2 hover:text-[#E02885]'}
        style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
      >
        {url}
      </a>,
    );
    if (rest) nodes.push(rest);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < source.length) nodes.push(...renderMentions(source.slice(lastIndex), `t${key++}`));

  const Tag = as as any;
  return (
    // min-w-0 + overflow-wrap:anywhere keep any long word or link inside the card
    <Tag
      ref={ref}
      className={`min-w-0 break-words ${className}`}
      style={{ overflowWrap: 'anywhere', ...style }}
      onClick={onClick}
    >
      {nodes.length > 0 ? nodes : source}
    </Tag>
  );
});
