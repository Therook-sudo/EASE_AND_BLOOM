'use client';

import { Dispatch, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from './api';
import { Post } from './types';

interface FeedPage {
  items: Post[];
  nextCursor?: string | null;
}

interface Options {
  /** e.g. '/posts' or '/posts?communityId=…&sort=recent'. null = nothing to load yet. */
  endpoint: string | null;
  setPosts: Dispatch<SetStateAction<Post[]>>;
  setLoading?: (loading: boolean) => void;
}

const withCursor = (endpoint: string, cursor: string) =>
  `${endpoint}${endpoint.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}`;

/** Is post `a` older than post `b` in feed order (newest first, id breaks ties)? */
const isOlder = (a: Post, b: Post) => {
  const ta = new Date(a.createdAt).getTime();
  const tb = new Date(b.createdAt).getTime();
  return ta < tb || (ta === tb && a.id < b.id);
};

const clean = (items: Post[] | undefined) => (Array.isArray(items) ? items.filter((p) => p && p.id) : []);

/**
 * A feed that keeps going: older posts load in small pages as she nears the bottom.
 *
 * Kind to the server: one page at a time, only when she scrolls, never a retry
 * loop after a failure (she taps "Try again"), and the background refresh only
 * re-reads the newest page instead of everything she has scrolled through.
 */
export function usePagedFeed({ endpoint, setPosts, setLoading }: Options) {
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);

  // Bumped when the feed is (re)loaded from the top, so late answers for an old feed are ignored
  const generation = useRef(0);
  const busy = useRef(false);
  // How many older pages she has scrolled into since the feed last loaded from the top
  const pagesLoaded = useRef(0);
  const cursorRef = useRef<string | null>(null);
  cursorRef.current = nextCursor;

  /** First page. `silent` is the background refresh: merge new posts in, keep older pages. */
  const load = useCallback(
    async (silent = false) => {
      if (!endpoint) return;
      const gen = silent ? generation.current : ++generation.current;
      if (!silent) {
        busy.current = false;
        pagesLoaded.current = 0;
        setLoadingMore(false);
        setLoadMoreFailed(false);
        setLoading?.(true);
      }
      try {
        const res = await apiRequest<FeedPage>(endpoint);
        if (gen !== generation.current) return;
        const fresh = clean(res?.items);
        const freshCursor = res?.nextCursor ?? null;

        if (!silent) {
          setPosts(fresh);
          setNextCursor(freshCursor);
          return;
        }

        // Background refresh: the newest page replaces the top; pages she already
        // scrolled to stay underneath, so she is never thrown back to the top.
        const boundary = [...fresh].reverse().find((p) => !p.isPinned);
        if (pagesLoaded.current === 0 || !freshCursor || !boundary) {
          // Still on the first page: the refreshed page is the whole feed she sees
          setPosts(fresh);
          setNextCursor(freshCursor);
          return;
        }
        setPosts((prev) => {
          const ids = new Set(fresh.map((p) => p.id));
          const older = prev.filter((p) => !p.isPinned && !ids.has(p.id) && isOlder(p, boundary));
          return [...fresh, ...older];
        });
      } catch {
        if (!silent && gen === generation.current) {
          setPosts([]);
          setNextCursor(null);
        }
      } finally {
        if (!silent && gen === generation.current) setLoading?.(false);
      }
    },
    [endpoint, setPosts, setLoading],
  );

  /** Next older page. Does nothing while a page is already on its way. */
  const loadMore = useCallback(async () => {
    const cursor = cursorRef.current;
    if (!endpoint || !cursor || busy.current) return;
    busy.current = true;
    const gen = generation.current;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const res = await apiRequest<FeedPage>(withCursor(endpoint, cursor));
      if (gen !== generation.current) return;
      const older = clean(res?.items);
      setPosts((prev) => {
        const ids = new Set(prev.map((p) => p.id));
        return [...prev, ...older.filter((p) => !ids.has(p.id))];
      });
      setNextCursor(res?.nextCursor ?? null);
      pagesLoaded.current += 1;
    } catch {
      if (gen === generation.current) setLoadMoreFailed(true);
    } finally {
      if (gen === generation.current) {
        busy.current = false;
        setLoadingMore(false);
      }
    }
  }, [endpoint, setPosts]);

  // Watch an invisible marker under the last post; start loading a little before she reaches it
  const [sentinel, setSentinel] = useState<HTMLElement | null>(null);
  const sentinelRef = useCallback((el: HTMLElement | null) => setSentinel(el), []);

  useEffect(() => {
    if (!sentinel || !nextCursor || loadingMore || loadMoreFailed) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinel, nextCursor, loadingMore, loadMoreFailed, loadMore]);

  return {
    load,
    loadMore,
    sentinelRef,
    hasMore: Boolean(nextCursor),
    loadingMore,
    loadMoreFailed,
  };
}
