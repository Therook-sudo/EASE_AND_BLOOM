import React from 'react';
import { BadgeCheck } from 'lucide-react';

const TEAM_ROLES = ['MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN'];

export const isTeamRole = (role?: string | null) => Boolean(role && TEAM_ROLES.includes(role));

/**
 * A small pink "Mod" badge beside the name of anyone on the Ease & Bloom team
 * (moderators, the crisis lead and the founder), so members know who to trust.
 * Never shown on anonymous posts or replies: those never carry a role.
 */
export function ModBadge({ role, className = '' }: { role?: string | null; className?: string }) {
  if (!isTeamRole(role)) return null;
  return (
    <span
      title="Ease & Bloom moderator"
      aria-label="Moderator"
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#FFF0F7] px-1.5 py-0.5 align-middle text-[10px] font-bold leading-none text-[#E0479E] ${className}`}
    >
      <BadgeCheck className="h-3 w-3" aria-hidden="true" />
      Mod
    </span>
  );
}
