'use client';

import React from 'react';

export interface ActivityStats {
  trackingSince: string | null;
  daysTracked: number;
  activeToday: number;
  active7Days: number;
  active30Days: number;
  averageDaily: number;
  stickinessPercent: number | null;
  contributors7Days: number;
  series: Array<{ date: string; count: number }>;
}

/** Active-member numbers and a 30-day chart for the admin overview. */
export function ActiveMembersCard({ activity, loading }: { activity?: ActivityStats; loading: boolean }) {
  const cards: Array<{ label: string; value?: number | null; suffix?: string; hint: string; headline?: boolean }> = [
    { label: 'Active today', value: activity?.activeToday, hint: 'So far today' },
    { label: 'Active this week', value: activity?.active7Days, hint: 'Last 7 days', headline: true },
    { label: 'Active this month', value: activity?.active30Days, hint: 'Last 30 days' },
    {
      label: 'Stickiness',
      value: activity?.stickinessPercent,
      suffix: '%',
      hint: 'Average day ÷ month. 20%+ is healthy',
    },
    { label: 'Contributors this week', value: activity?.contributors7Days, hint: 'Did more than read' },
  ];

  const series = activity?.series || [];
  const max = Math.max(1, ...series.map((d) => d.count));

  return (
    <div className="p-5 rounded-2xl bg-white border border-[#EBE5DF] shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-[#292524]">Active members</p>
          <p className="text-[11px] text-[#78716C] leading-relaxed max-w-xl">
            A member counts as active on a day she opens the app while signed in (Lagos time).
            Contributors also posted, replied, reacted, voted or sent a message.
          </p>
        </div>
        {activity?.trackingSince && activity.daysTracked < 30 && (
          <span className="px-2.5 py-1 rounded-full bg-[#FFF8F6] border border-[#F5D5C8] text-[10px] font-semibold text-[#9A3B22]">
            Tracking began {activity.trackingSince}, so weekly and monthly numbers are still filling in
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className={`p-4 rounded-2xl border ${
              card.headline ? 'bg-[#FFF0F7] border-[#F9C9E6]' : 'bg-[#FAF7F5] border-[#EBE5DF]'
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#78716C]">{card.label}</p>
            <p className="mt-1.5 font-serif text-2xl font-bold text-[#292524]">
              {card.value === undefined || card.value === null
                ? loading
                  ? '…'
                  : '-'
                : `${card.value.toLocaleString()}${card.suffix || ''}`}
            </p>
            <p className="mt-1 text-[10px] text-[#A8A29E]">{card.hint}</p>
          </div>
        ))}
      </div>

      {activity?.trackingSince ? (
        <div>
          <p className="text-[11px] font-semibold text-[#78716C] mb-2">Active members per day, last 30 days</p>
          <div className="flex items-end gap-1 h-28">
            {series.map((day) => (
              <div
                key={day.date}
                className="flex-1 group flex items-end h-full"
                title={`${day.date}: ${day.count} active member${day.count === 1 ? '' : 's'}`}
              >
                <div
                  className={`w-full rounded-t-md transition-colors ${
                    day.count > 0 ? 'bg-[#5B103F] group-hover:bg-[#7A1F58]' : 'bg-[#F3EFEA]'
                  }`}
                  style={{ height: `${Math.max(4, (day.count / max) * 100)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2 text-[10px] text-[#A8A29E]">
            <span>{series[0]?.date}</span>
            <span>{series[series.length - 1]?.date}</span>
          </div>
        </div>
      ) : (
        <div className="h-20 rounded-xl bg-[#FAF7F5] flex items-center justify-center text-xs text-[#78716C] text-center px-4">
          {loading ? 'Loading activity…' : 'No activity recorded yet. Numbers appear as members open the app.'}
        </div>
      )}
    </div>
  );
}
