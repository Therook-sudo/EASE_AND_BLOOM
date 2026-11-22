'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { timeAgo } from '../../lib/time';
import { BunnyLoader } from '../ui/BunnyLoader';

interface Person {
  id: string;
  username: string;
  displayName: string;
  isSuspended?: boolean;
}

interface ReportItem {
  id: string;
  targetType: 'post' | 'comment' | 'user' | 'message' | 'link';
  targetId: string | null;
  reason: string;
  details: string | null;
  snapshot: string | null;
  status: 'open' | 'actioned' | 'dismissed';
  resolution: string | null;
  createdAt: string;
  reporter: Person | null;
  byApp: boolean;
  /** Which automatic check raised it, when the app opened the report itself */
  appCheck?: 'link' | 'safety' | null;
  reportedUser: Person | null;
  openReportsAgainstUser: number;
  canBanWebsite?: boolean;
}

const REASON_LABEL: Record<string, string> = {
  scam: 'Scam or spam',
  harassment: 'Harassment or bullying',
  hate: 'Hate',
  health_misinfo: 'Harmful health claims',
  sexual: 'Sexual content',
  self_harm: 'Someone may be at risk',
  other: 'Something else',
  scam_link: 'Unsafe link stopped',
};

const TYPE_LABEL: Record<string, string> = {
  post: 'Post',
  comment: 'Reply',
  user: 'Account',
  message: 'Message',
  link: 'Link',
};

/** The moderators' list of reports, with what to do about each. */
export function ReportsQueue({ onCount }: { onCount?: (open: number) => void }) {
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [items, setItems] = useState<ReportItem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await apiRequest<ReportItem[]>(`/moderation/reports?status=${filter}`);
      setItems(data);
      if (filter === 'open') onCount?.(data.length);
    } catch (err: any) {
      setItems([]);
      setError(err.message || 'Could not load reports.');
    }
  }, [filter, onCount]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (item: ReportItem, action: 'dismiss' | 'remove' | 'suspend' | 'ban_website') => {
    if (action === 'suspend' && !confirm(`Pause @${item.reportedUser?.username}'s account? They won't be able to sign in until you lift it.`)) return;
    if (action === 'remove' && !confirm('Remove this for everyone?')) return;
    setBusy(item.id);
    try {
      const res = await apiRequest<{ message: string }>(`/moderation/reports/${item.id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      toast(res.message, 'success');
      await load();
    } catch (err: any) {
      toast(err.message || 'Could not update this report.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const btn = 'px-4 py-2 rounded-full text-xs font-semibold transition-colors disabled:opacity-50';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#292524]">Reports</h3>
          <p className="text-xs text-[#78716C]">
            From members, and unsafe links the app stopped. Posts or replies reported by 3 different members are hidden
            until you review them.
          </p>
        </div>
        <div className="flex bg-white border border-[#EBE5DF] rounded-full p-1 text-xs font-semibold">
          {(['open', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded-full ${filter === f ? 'bg-[#5B103F] text-white' : 'text-[#78716C]'}`}
            >
              {f === 'open' ? 'To review' : 'All'}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}

      {!items ? (
        <BunnyLoader label="Bunny is gathering reports…" />
      ) : items.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-[#EBE5DF] text-center text-sm text-[#78716C]">
          {filter === 'open' ? 'Nothing to review.' : 'No reports yet.'}
        </div>
      ) : (
        items.map((item) => (
          <div key={item.id} className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-full bg-[#F5ECE9] text-[#C86D51] text-xs font-bold">
                  {TYPE_LABEL[item.targetType] || item.targetType} · {REASON_LABEL[item.reason] || item.reason}
                </span>
                {item.status !== 'open' && (
                  <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-600 text-xs font-semibold">
                    {item.resolution || item.status}
                  </span>
                )}
              </div>
              <span className="text-xs text-[#78716C]">{timeAgo(item.createdAt)}</span>
            </div>

            <div className="text-xs text-[#57534E] space-y-0.5">
              <p>
                <strong>About:</strong>{' '}
                {!item.reportedUser && item.targetType === 'link' ? (
                  <span>the website {item.targetId}</span>
                ) : item.reportedUser ? (
                  <Link href={`/u/${item.reportedUser.username}`} className="underline">
                    {item.reportedUser.displayName} (@{item.reportedUser.username})
                  </Link>
                ) : (
                  'a deleted account'
                )}
                {item.reportedUser?.isSuspended && <span className="ml-1 text-rose-600 font-semibold">· paused</span>}
                {item.openReportsAgainstUser > 1 && (
                  <span className="ml-1 text-amber-700 font-semibold">· {item.openReportsAgainstUser} open reports</span>
                )}
              </p>
              <p>
                <strong>From:</strong>{' '}
                {item.byApp
                  ? item.appCheck === 'safety'
                    ? 'the app (automatic safety check)'
                    : 'the app (automatic link check)'
                  : item.reporter
                    ? `@${item.reporter.username}`
                    : 'a deleted account'}
              </p>
            </div>

            {item.snapshot && (
              <div className="p-4 rounded-xl bg-[#FAF7F5] border border-[#EBE5DF] text-sm text-[#292524] whitespace-pre-wrap break-words">
                {item.snapshot}
              </div>
            )}
            {item.details && (
              <p className="text-xs text-[#78716C]">
                <strong>Details:</strong> {item.details}
              </p>
            )}
            {item.targetType === 'post' && item.targetId && (
              <Link href={`/p/${item.targetId}`} className="inline-block text-xs font-semibold text-[#5B103F] underline">
                Open the post
              </Link>
            )}

            {item.status === 'open' && (
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <button type="button" disabled={busy === item.id} onClick={() => act(item, 'dismiss')} className={`${btn} bg-stone-100 text-stone-700 hover:bg-stone-200`}>
                  {item.targetType === 'link' ? 'Mark as fine' : 'No rule broken'}
                </button>
                {['post', 'comment', 'message'].includes(item.targetType) && (
                  <button type="button" disabled={busy === item.id} onClick={() => act(item, 'remove')} className={`${btn} bg-[#5B103F] text-white hover:bg-[#480c32]`}>
                    Remove it
                  </button>
                )}
                {item.canBanWebsite && (
                  <button type="button" disabled={busy === item.id} onClick={() => act(item, 'ban_website')} className={`${btn} bg-[#5B103F] text-white hover:bg-[#480c32]`}>
                    Ban this website
                  </button>
                )}
                {item.reportedUser && !item.reportedUser.isSuspended && (
                  <button type="button" disabled={busy === item.id} onClick={() => act(item, 'suspend')} className={`${btn} bg-rose-600 text-white hover:bg-rose-700`}>
                    Pause account
                  </button>
                )}
              </div>
            )}
          </div>
        ))
      )}

      <BannedWebsites />
    </div>
  );
}

/** Websites the team has banned: links to them can't be posted. */
function BannedWebsites() {
  const [sites, setSites] = useState<{ domain: string; reason: string | null }[]>([]);
  const [domain, setDomain] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiRequest<{ domain: string; reason: string | null }[]>('/moderation/banned-websites')
      .then(setSites)
      .catch(() => setSites([]));
  }, []);
  useEffect(() => load(), [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domain.trim()) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/moderation/banned-websites', {
        method: 'POST',
        body: JSON.stringify({ domain }),
      });
      toast(res.message, 'success');
      setDomain('');
      load();
    } catch (err: any) {
      toast(err.message || 'Could not ban that website.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (d: string) => {
    try {
      await apiRequest(`/moderation/banned-websites/${encodeURIComponent(d)}`, { method: 'DELETE' });
      load();
    } catch (err: any) {
      toast(err.message || 'Could not update.', 'error');
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm space-y-3">
      <div>
        <h4 className="font-bold text-sm text-[#292524]">Banned websites</h4>
        <p className="text-xs text-[#78716C]">Links to these can&apos;t be posted anywhere in the app.</p>
      </div>
      <form onSubmit={add} className="flex gap-2">
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="e.g. scam-site.xyz"
          className="flex-1 px-3.5 py-2 bg-white border border-[#EBE5DF] rounded-full text-xs focus:outline-none focus:border-[#5B103F]"
        />
        <button type="submit" disabled={busy || !domain.trim()} className="px-4 py-2 rounded-full bg-[#5B103F] text-white text-xs font-semibold disabled:opacity-50">
          Ban
        </button>
      </form>
      {sites.length === 0 ? (
        <p className="text-xs text-[#78716C]">None yet.</p>
      ) : (
        <ul className="divide-y divide-[#F0ECE7]">
          {sites.map((s) => (
            <li key={s.domain} className="py-2 flex items-center justify-between gap-2">
              <span className="text-xs text-[#292524]">
                {s.domain}
                {s.reason && <span className="text-[#78716C]"> · {s.reason}</span>}
              </span>
              <button type="button" onClick={() => remove(s.domain)} className="text-xs font-semibold text-[#5B103F] underline">
                Allow again
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
