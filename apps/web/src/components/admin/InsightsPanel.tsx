'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { BunnyLoader } from '../ui/BunnyLoader';

interface RankRow {
  label: string;
  posts: number;
  engagement: number;
  perPost: number;
}

interface Insights {
  periodDays: number;
  totals: { posts: number; likesAndHugs: number; replies: number };
  topics: RankRow[];
  communities: RankRow[];
  postKinds: RankRow[];
  topPosts: Array<{
    id: string;
    snippet: string;
    by: string;
    community: string | null;
    likes: number;
    hugs: number;
    replies: number;
    kind: string;
  }>;
  activeHours: Array<{ hour: number; count: number }>;
}

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? 'am' : 'pm'}`;

function RankList({ title, hint, rows, empty }: { title: string; hint: string; rows: RankRow[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.engagement));
  return (
    <div className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm">
      <p className="text-sm font-bold text-[#292524]">{title}</p>
      <p className="text-[11px] text-[#78716C] mb-3">{hint}</p>
      {rows.length === 0 ? (
        <p className="text-xs text-[#78716C]">{empty}</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.label}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#292524] truncate pr-2">{r.label}</span>
                <span className="text-[#78716C] shrink-0">
                  {r.engagement.toLocaleString()} · {r.posts} post{r.posts === 1 ? '' : 's'} · {r.perPost}/post
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-[#F3EFEA] overflow-hidden">
                <div className="h-full rounded-full bg-[#FE6CC5]" style={{ width: `${(r.engagement / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** "What members love": aggregate audience insights for the founder and crisis leads. */
export function InsightsPanel() {
  const [data, setData] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<Insights>('/admin/insights'));
    } catch (err: any) {
      setError(err?.message || 'Could not load insights.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const maxHour = data ? Math.max(1, ...data.activeHours.map((h) => h.count)) : 1;
  const busiest = data
    ? [...data.activeHours].sort((a, b) => b.count - a.count).slice(0, 3).filter((h) => h.count > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif font-bold text-lg text-[#292524]">What members love</h2>
          <p className="text-xs text-[#78716C] max-w-2xl leading-relaxed">
            The last 30 days, as totals only. Engagement means likes, hugs and replies added together. Use it to plan
            more of what members enjoy. It never shows what any one member liked.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#EBE5DF] text-xs font-bold text-[#292524] hover:bg-stone-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-[#FFF0ED] border border-[#F5D5C8] text-xs text-[#9A3B22]">{error}</div>
      )}

      {!data ? (
        loading ? <BunnyLoader label="Bunny is counting the likes…" /> : null
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Posts', value: data.totals.posts },
              { label: 'Likes & hugs', value: data.totals.likesAndHugs },
              { label: 'Replies', value: data.totals.replies },
            ].map((c) => (
              <div key={c.label} className="p-4 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#78716C]">{c.label}</p>
                <p className="mt-1.5 font-serif text-2xl font-bold text-[#292524]">{c.value.toLocaleString()}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RankList
              title="Topics members love"
              hint="Hashtags ranked by total engagement"
              rows={data.topics}
              empty="No hashtags used in the last 30 days."
            />
            <RankList
              title="Most active communities"
              hint="Where the conversation happens"
              rows={data.communities}
              empty="No posts in the last 30 days."
            />
            <RankList
              title="Which kinds of posts do best"
              hint="Compare the per-post number: it's fair even when one kind is posted more"
              rows={data.postKinds}
              empty="No posts in the last 30 days."
            />

            <div className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm">
              <p className="text-sm font-bold text-[#292524]">When members are active</p>
              <p className="text-[11px] text-[#78716C] mb-3">
                Likes, hugs and replies by hour (Lagos time).{' '}
                {busiest.length > 0 && (
                  <>Busiest: {busiest.map((h) => hourLabel(h.hour)).join(', ')}. Good times to post.</>
                )}
              </p>
              <div className="flex items-end gap-0.5 h-24">
                {data.activeHours.map((h) => (
                  <div
                    key={h.hour}
                    className="flex-1 flex items-end h-full"
                    title={`${hourLabel(h.hour)}: ${h.count}`}
                  >
                    <div
                      className={`w-full rounded-t ${h.count > 0 ? 'bg-[#5B103F]' : 'bg-[#F3EFEA]'}`}
                      style={{ height: `${Math.max(4, (h.count / maxHour) * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between mt-1.5 text-[10px] text-[#A8A29E]">
                <span>12am</span>
                <span>6am</span>
                <span>12pm</span>
                <span>6pm</span>
                <span>11pm</span>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm">
            <p className="text-sm font-bold text-[#292524]">Most-loved posts</p>
            <p className="text-[11px] text-[#78716C] mb-3">The five posts with the most likes, hugs and replies</p>
            {data.topPosts.length === 0 ? (
              <p className="text-xs text-[#78716C]">No posts in the last 30 days.</p>
            ) : (
              <div className="divide-y divide-[#F0ECE7]">
                {data.topPosts.map((p) => (
                  <Link key={p.id} href={`/p/${p.id}`} className="block py-3 hover:bg-[#FAF7F5] -mx-2 px-2 rounded-xl">
                    <p className="text-xs text-[#292524] line-clamp-2">{p.snippet || `(${p.kind})`}</p>
                    <p className="text-[11px] text-[#78716C] mt-1">
                      {p.by}
                      {p.community ? ` · ${p.community}` : ''} · {p.kind} · ♥ {p.likes} · 🤗 {p.hugs} · {p.replies}{' '}
                      repl{p.replies === 1 ? 'y' : 'ies'}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
