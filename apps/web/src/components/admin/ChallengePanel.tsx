'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, Trophy } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { BunnyLoader } from '../ui/BunnyLoader';

interface Friend {
  username: string | null;
  displayName: string;
  joinedAt: string | null;
  posts: number;
  replies: number;
  isSuspended: boolean;
}

interface Row {
  rank: number | null;
  userId: string;
  username: string | null;
  displayName: string;
  total: number;
  tasksDone: number;
  taskPoints: number;
  invitePoints: number;
  reachedScoreAt: string | null;
  daysDone: number[];
  eligible: boolean;
  notEligibleReason: string | null;
  friends: Friend[];
}

interface Standings {
  phase: 'before' | 'live' | 'closed';
  day: number | null;
  participants: number;
  rows: Row[];
}

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', {
        timeZone: 'Africa/Lagos',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '–';

/**
 * December Challenge standings, for the team only. Points are added up
 * automatically from the ledger; ties go to whoever reached her score first.
 */
export function ChallengePanel() {
  const [data, setData] = useState<Standings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await apiRequest<Standings>('/challenge/standings'));
    } catch (err: any) {
      setError(err?.message || 'Could not load the standings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <BunnyLoader />;

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm flex items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#2C2623]">
            <Trophy className="w-4 h-4 text-[#FE6CC5]" /> December Challenge standings
          </h2>
          <p className="mt-1 text-xs text-stone-500 max-w-xl">
            Points are added up automatically. Highest points first; on a tie, whoever reached her final
            score first ranks higher. Team accounts and suspended members can't win and are listed at the
            bottom. Members never see anyone else's points.
          </p>
          {data && (
            <p className="mt-2 text-xs font-semibold text-stone-600">
              {data.participants} joined ·{' '}
              {data.phase === 'before' ? 'Not started yet' : data.phase === 'closed' ? 'Closed (final)' : `Day ${data.day} is live`}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={load}
          className="shrink-0 flex items-center gap-1.5 rounded-full border border-[#EBE5DF] px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      {data && (
        <div className="rounded-2xl bg-white border border-[#EBE5DF] shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-stone-400 border-b border-[#F0ECE7]">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Tasks done</th>
                <th className="px-4 py-3 text-right">Task pts</th>
                <th className="px-4 py-3 text-right">Invite pts</th>
                <th className="px-4 py-3">Reached score at</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-stone-400">
                    Nobody has joined yet.
                  </td>
                </tr>
              )}
              {data.rows.map((r) => (
                <React.Fragment key={r.userId}>
                  <tr
                    onClick={() => setOpen(open === r.userId ? null : r.userId)}
                    className={`border-b border-[#F7F4F0] cursor-pointer hover:bg-[#FAF7F5] ${
                      r.eligible ? '' : 'opacity-60'
                    } ${r.rank && r.rank <= 5 ? 'bg-[#FFF0F7]/50' : ''}`}
                  >
                    <td className="px-4 py-3 font-bold text-[#B5176F]">{r.rank ?? '–'}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#2C2623]">{r.displayName}</p>
                      <p className="text-xs text-stone-400">
                        {r.username ? (
                          <Link href={`/u/${r.username}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                            @{r.username}
                          </Link>
                        ) : null}
                        {r.notEligibleReason && ` · ${r.notEligibleReason}`}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#2C2623]">{r.total}</td>
                    <td className="px-4 py-3 text-right">{r.tasksDone}</td>
                    <td className="px-4 py-3 text-right">{r.taskPoints}</td>
                    <td className="px-4 py-3 text-right">{r.invitePoints}</td>
                    <td className="px-4 py-3 font-mono text-xs text-stone-500">{when(r.reachedScoreAt)}</td>
                  </tr>
                  {open === r.userId && (
                    <tr className="border-b border-[#F7F4F0] bg-[#FAF7F5]">
                      <td />
                      <td colSpan={6} className="px-4 py-3 text-xs text-stone-600 space-y-2">
                        <p>
                          <span className="font-semibold">Days done:</span>{' '}
                          {r.daysDone.length ? r.daysDone.join(', ') : 'none yet'}
                        </p>
                        <div>
                          <p className="font-semibold">Friends she invited ({r.friends.length})</p>
                          {r.friends.length === 0 ? (
                            <p className="text-stone-400">None</p>
                          ) : (
                            <ul className="mt-1 space-y-0.5">
                              {r.friends.map((f, i) => (
                                <li key={i}>
                                  {f.displayName} {f.username && `@${f.username}`} · joined {when(f.joinedAt)} · {f.posts}{' '}
                                  posts, {f.replies} replies
                                  {f.isSuspended && <span className="text-rose-600"> · suspended</span>}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
