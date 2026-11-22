'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { timeAgo } from '../../lib/time';

type Role = 'MEMBER' | 'MODERATOR' | 'CRISIS_LEAD' | 'SUPER_ADMIN';

interface MemberRow {
  id: string;
  email: string;
  role: Role;
  quizVerified: boolean;
  isSuspended: boolean;
  createdAt: string;
  lastSeenAt: string | null;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  posts: number;
}

interface MembersResponse {
  total: number;
  page: number;
  pageSize: number;
  members: MemberRow[];
}

type Sort = 'newest' | 'active' | 'quiet';

const SORT_LABEL: Record<Sort, string> = {
  newest: 'Newest members',
  active: 'Recently active',
  quiet: 'Gone quiet (longest unseen)',
};

const ROLE_LABEL: Record<Role, string> = {
  MEMBER: 'Member',
  MODERATOR: 'Moderator',
  CRISIS_LEAD: 'Crisis lead',
  SUPER_ADMIN: 'Founder (super admin)',
};

const ROLE_HELP: Record<Role, string> = {
  MEMBER: 'Normal member, no admin desk.',
  MODERATOR: 'Reports queue, Community Notes and the simulator.',
  CRISIS_LEAD: 'Everything except changing roles, including crisis alerts.',
  SUPER_ADMIN: 'Everything, including changing roles.',
};

/** Real member list for the admin desk. Only the founder can change roles. */
export function MembersPanel({
  canEditRoles,
  currentUserId,
}: {
  canEditRoles: boolean;
  currentUserId?: string;
}) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<Sort>('newest');
  const [data, setData] = useState<MembersResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), sort });
      if (search) params.set('search', search);
      setData(await apiRequest<MembersResponse>(`/admin/members?${params.toString()}`));
    } catch (err: any) {
      setError(err?.message || 'Could not load members.');
    } finally {
      setLoading(false);
    }
  }, [page, search, sort]);

  useEffect(() => {
    load();
  }, [load]);

  // Search as she types, after a short pause
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const changeRole = async (member: MemberRow, role: Role) => {
    if (role === member.role) return;
    const name = member.displayName || member.email;
    if (!window.confirm(`Make ${name} a ${ROLE_LABEL[role]}?\n\n${ROLE_HELP[role]}`)) return;
    setSavingId(member.id);
    try {
      await apiRequest(`/admin/members/${member.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setData((prev) =>
        prev
          ? { ...prev, members: prev.members.map((m) => (m.id === member.id ? { ...m, role } : m)) }
          : prev,
      );
      toast(`${name} is now ${ROLE_LABEL[role]}. She needs to sign out and back in to see the change.`, 'success');
    } catch (err: any) {
      toast(err?.message || 'Could not change the role.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const toggleSuspension = async (member: MemberRow) => {
    const name = member.displayName || member.email;
    const suspend = !member.isSuspended;
    let reason: string | undefined;
    if (suspend) {
      const answer = window.prompt(
        `Suspend ${name}?\n\nShe will be signed out and cannot sign back in until you restore her. ` +
          'Optional: add a short reason (she will see it when she tries to sign in).',
        '',
      );
      if (answer === null) return; // cancelled
      reason = answer.trim() || undefined;
    } else if (!window.confirm(`Restore ${name}? She will be able to sign in again.`)) {
      return;
    }

    setSavingId(member.id);
    try {
      await apiRequest(`/admin/members/${member.id}/suspension`, {
        method: 'PATCH',
        body: JSON.stringify({ suspended: suspend, reason }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((m) => (m.id === member.id ? { ...m, isSuspended: suspend } : m)),
            }
          : prev,
      );
      toast(suspend ? `${name} is suspended.` : `${name} is restored and can sign in again.`, 'success');
    } catch (err: any) {
      toast(err?.message || 'Could not update the account.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="bg-white rounded-3xl p-6 border border-[#EBE5DF] shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#292524]">Members</h3>
          <p className="text-xs text-[#78716C] mt-1">
            {data ? `${data.total.toLocaleString()} member${data.total === 1 ? '' : 's'}` : 'Everyone who has signed up'}
            {canEditRoles
              ? ' · Use the role menu to add moderators and crisis leads. They must sign out and back in afterwards.'
              : ' · Only the founder can change roles.'}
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

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by email, @username or name"
            className="w-full pl-10 pr-4 py-2.5 rounded-full border border-[#EBE5DF] text-sm outline-none focus:border-[#C86D51] focus:ring-1 focus:ring-[#C86D51]"
          />
        </div>
        <select
          value={sort}
          onChange={(e) => {
            setPage(1);
            setSort(e.target.value as Sort);
          }}
          aria-label="Sort members"
          className="px-4 py-2.5 rounded-full border border-[#EBE5DF] bg-white text-sm text-[#292524] outline-none focus:border-[#C86D51]"
        >
          {(Object.keys(SORT_LABEL) as Sort[]).map((k) => (
            <option key={k} value={k}>
              {SORT_LABEL[k]}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-[#FFF0ED] border border-[#F5D5C8] text-xs text-[#9A3B22]">{error}</div>
      )}

      <div className="divide-y divide-[#F0ECE7] border border-[#F0ECE7] rounded-2xl overflow-hidden">
        {!data ? (
          <p className="p-5 text-xs text-[#78716C]">{loading ? 'Loading members…' : 'No data yet.'}</p>
        ) : data.members.length === 0 ? (
          <p className="p-5 text-xs text-[#78716C]">No members match that search.</p>
        ) : (
          data.members.map((m) => {
            const isSelf = m.id === currentUserId;
            return (
              <div key={m.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-[#F3EFEA] border border-[#EBE5DF] shrink-0 flex items-center justify-center text-xs font-bold text-[#78716C]">
                    {m.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      (m.displayName || m.email).charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#292524] truncate">
                      {m.username ? (
                        <Link href={`/u/${m.username}`} className="hover:underline">
                          {m.displayName || m.email}
                        </Link>
                      ) : (
                        m.displayName || m.email
                      )}
                      {isSelf && <span className="ml-1.5 text-[10px] font-bold text-[#C86D51]">(you)</span>}
                    </p>
                    <p className="text-[11px] text-[#78716C] truncate">
                      {m.username ? `@${m.username} · ` : ''}
                      {m.email}
                    </p>
                    <p className="text-[10px] text-[#A8A29E] mt-0.5">
                      Joined{' '}
                      {new Date(m.createdAt).toLocaleDateString(undefined, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · {m.posts} post{m.posts === 1 ? '' : 's'} ·{' '}
                      {m.lastSeenAt ? `Last seen ${timeAgo(m.lastSeenAt)}` : 'Not seen since tracking began'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {m.quizVerified ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#EEF6ED] text-[#4F7A4C] text-[10px] font-bold">
                      Quiz passed
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-[#F3EFEA] text-[#78716C] text-[10px] font-bold">
                      Quiz pending
                    </span>
                  )}
                  {m.isSuspended && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FFF0ED] text-[#9A3B22] text-[10px] font-bold">
                      Suspended
                    </span>
                  )}
                  {canEditRoles && !isSelf ? (
                    <select
                      value={m.role}
                      disabled={savingId === m.id}
                      onChange={(e) => changeRole(m, e.target.value as Role)}
                      aria-label={`Role for ${m.displayName || m.email}`}
                      className="text-[11px] font-semibold rounded-full border border-[#EBE5DF] bg-white px-2.5 py-1 text-[#292524] outline-none focus:border-[#C86D51] disabled:opacity-50"
                    >
                      {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-[#F5ECE9] text-[#C86D51] text-[10px] font-bold">
                      {ROLE_LABEL[m.role]}
                    </span>
                  )}
                  {/* Team accounts must be set back to Member before they can be suspended */}
                  {!isSelf && (m.isSuspended || m.role === 'MEMBER') && (
                    <button
                      type="button"
                      onClick={() => toggleSuspension(m)}
                      disabled={savingId === m.id}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors disabled:opacity-50 ${
                        m.isSuspended
                          ? 'border-[#CFE3CD] text-[#4F7A4C] hover:bg-[#EEF6ED]'
                          : 'border-[#F5D5C8] text-[#9A3B22] hover:bg-[#FFF0ED]'
                      }`}
                    >
                      {m.isSuspended ? 'Restore' : 'Suspend'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {data && totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-[#78716C]">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
            className="px-4 py-2 rounded-full border border-[#EBE5DF] font-bold disabled:opacity-40"
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || loading}
            className="px-4 py-2 rounded-full border border-[#EBE5DF] font-bold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
