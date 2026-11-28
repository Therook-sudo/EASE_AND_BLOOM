'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RichText } from './RichText';

// Measure before paint in the browser (no flash of the full text); plain effect on the server
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface Props {
  text: string;
  /** How many lines to show before "Show more" */
  lines?: number;
  className?: string;
  onClick?: () => void;
}

/**
 * Post text that shows the first few lines on the feed, with "Show more" to
 * open the rest right there and "Show less" to fold it back. Short posts show
 * in full with no button.
 */
export function ExpandableText({ text, lines = 8, className, onClick }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    // Only offer "Show more" when the clamp is actually hiding something
    const check = () => setOverflowing(el.scrollHeight - el.clientHeight > 2);
    check();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [text, lines, expanded]);

  // A new post (or an edited one) starts folded again
  useEffect(() => setExpanded(false), [text]);

  return (
    <div>
      <RichText
        ref={ref}
        text={text}
        onClick={onClick}
        className={className}
        style={
          expanded
            ? undefined
            : { display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
        }
      />
      {(overflowing || expanded) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((v) => !v);
          }}
          aria-expanded={expanded}
          className="mt-1 text-xs sm:text-sm font-semibold text-[#C2187A] hover:underline"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}
