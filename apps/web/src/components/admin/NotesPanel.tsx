'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ExternalLink, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { timeAgo } from '../../lib/time';

type NoteStatus = 'NEEDS_MORE_RATINGS' | 'CURRENTLY_RATED_HELPFUL' | 'NOT_HELPFUL';

interface NoteRow {
  id: string;
  summary: string;
  sourceUrl: string;
  classification: string;
  status: NoteStatus;
  helpfulScore: number;
  createdAt: string;
  authorName: string;
  authorHandle: string | null;
  postId: string;
  postSnippet: string;
  ratings: { total: number; helpful: number; somewhat: number; notHelpful: number };
}

interface NotesResponse {
  counts: Record<NoteStatus, number>;
  notes: NoteRow[];
}

const STATUS_LABEL: Record<NoteStatus, string> = {
  NEEDS_MORE_RATINGS: 'Needs more ratings',
  CURRENTLY_RATED_HELPFUL: 'Showing on post',
  NOT_HELPFUL: 'Rated not helpful',
};

const CLASS_LABEL: Record<string, string> = {
  MISLEADING_MEDICAL_CLAIM: 'Misleading health claim',
  MISSING_CONTEXT: 'Missing context',
  HELPFUL_CLARIFICATION: 'Helpful clarification',
};

/** Staff view of every Community Note, with a way to remove bad ones. */
export function NotesPanel() {
  const [filter, setFilter] = useState<NoteStatus | 'ALL'>('ALL');
  const [data, setData] = useState<NotesResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = filter === 'ALL' ? '' : `?status=${filter}`;
      setData(await apiRequest<NotesResponse>(`/admin/notes${qs}`));
    } catch (err: any) {
      setError(err?.message || 'Could not load Community Notes.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const removeNote = async (note: NoteRow) => {
    if (!window.confirm('Remove this note? It disappears from the post and its ratings are deleted. This cannot be undone.')) return;
    setRemovingId(note.id);
    try {
      await apiRequest(`/admin/notes/${note.id}`, { method: 'DELETE' });
      setData((prev) =>
        prev
          ? {
              counts: { ...prev.counts, [note.status]: Math.max(0, prev.counts[note.status] - 1) },
              notes: prev.notes.filter((n) => n.id !== note.id),
            }
          : prev,
      );
      toast('Note removed.', 'success');
    } catch (err: any) {
      toast(err?.message || 'Could not remove the note.', 'error');
    } finally {
      setRemovingId(null);
    }
  };

  const total = data
    ? data.counts.NEEDS_MORE_RATINGS + data.counts.CURRENTLY_RATED_HELPFUL + data.counts.NOT_HELPFUL
    : 0;

  const filters: Array<{ key: NoteStatus | 'ALL'; label: string; count?: number }> = [
    { key: 'ALL', label: 'All', count: data ? total : undefined },
    { key: 'NEEDS_MORE_RATINGS', label: STATUS_LABEL.NEEDS_MORE_RATINGS, count: data?.counts.NEEDS_MORE_RATINGS },
    { key: 'CURRENTLY_RATED_HELPFUL', label: STATUS_LABEL.CURRENTLY_RATED_HELPFUL, count: data?.counts.CURRENTLY_RATED_HELPFUL },
    { key: 'NOT_HELPFUL', label: STATUS_LABEL.NOT_HELPFUL, count: data?.counts.NOT_HELPFUL },
  ];

  return (
    <div className="bg-white rounded-3xl p-6 border border-[#EBE5DF] shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#292524]">Community Notes</h3>
          <p className="text-xs text-[#78716C] mt-1 max-w-2xl leading-relaxed">
            Members add notes with a source to posts that need context, and other members rate them. A note
            shows under the post once at least 3 people have rated it and 70% or more found it helpful.
            Remove notes that are spam, unkind, or cite a bad source.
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

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              filter === f.key ? 'bg-[#5B103F] text-white' : 'bg-[#FAF7F5] text-[#78716C] hover:bg-stone-100'
            }`}
          >
            {f.label}
            {f.count !== undefined && <span className="ml-1.5 opacity-80">{f.count}</span>}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-[#FFF0ED] border border-[#F5D5C8] text-xs text-[#9A3B22]">{error}</div>
      )}

      <div className="space-y-3">
        {!data ? (
          <p className="text-xs text-[#78716C]">{loading ? 'Loading notes…' : 'No data yet.'}</p>
        ) : data.notes.length === 0 ? (
          <p className="p-5 rounded-2xl bg-[#FAF7F5] text-xs text-[#78716C] text-center">
            No notes here yet. Members add them from a post&apos;s menu.
          </p>
        ) : (
          data.notes.map((n) => (
            <div key={n.id} className="p-4 rounded-2xl border border-[#EBE5DF] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-[#F5ECE9] text-[#C86D51] text-[10px] font-bold">
                    {STATUS_LABEL[n.status]}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FAF7F5] text-[#78716C] text-[10px] font-bold">
                    {CLASS_LABEL[n.classification] || n.classification}
                  </span>
                </div>
                <span className="text-[11px] text-[#A8A29E]">
                  {n.authorHandle ? `@${n.authorHandle}` : n.authorName} · {timeAgo(n.createdAt)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF7F5] text-xs text-[#78716C] leading-relaxed">
                <span className="font-semibold text-[#292524]">On post: </span>
                {n.postSnippet}
                {n.postSnippet.length >= 220 ? '…' : ''}
              </div>

              <p className="text-sm text-[#292524] leading-relaxed whitespace-pre-wrap">{n.summary}</p>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#78716C]">
                  <a
                    href={n.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 font-semibold text-[#C86D51] hover:underline max-w-[260px] truncate"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{n.sourceUrl}</span>
                  </a>
                  <span>
                    {n.ratings.total} rating{n.ratings.total === 1 ? '' : 's'}: {n.ratings.helpful} helpful ·{' '}
                    {n.ratings.somewhat} somewhat · {n.ratings.notHelpful} not helpful
                  </span>
                  <a href={`/p/${n.postId}`} className="font-semibold text-[#292524] hover:underline">
                    Open post
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => removeNote(n)}
                  disabled={removingId === n.id}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#F5D5C8] text-[11px] font-bold text-[#9A3B22] hover:bg-[#FFF0ED] disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {removingId === n.id ? 'Removing…' : 'Remove note'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
