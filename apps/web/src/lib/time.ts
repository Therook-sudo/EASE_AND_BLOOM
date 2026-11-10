/**
 * Human, gentle time formatting shared across feed, threads and comments.
 * Never render raw ISO timestamps (`2026-11-04T11:38:32.349Z`) to members.
 */

export function timeAgo(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '';

  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return 'just now';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days}d ago`;

  return formatDateShort(date);
}

export function formatDateShort(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

/**
 * Time left on a poll: "4d 6h left", "5h left", "20m left", or "Final results"
 * once it has closed.
 */
export function pollTimeLeft(expiresAt: string | Date | null | undefined): string {
  if (!expiresAt) return '';
  const end = new Date(expiresAt).getTime();
  if (Number.isNaN(end)) return '';

  const msLeft = end - Date.now();
  if (msLeft <= 0) return 'Final results';
  const minutes = Math.ceil(msLeft / 60000);
  if (minutes < 60) return `${minutes}m left`;

  // Nearest hour, so a fresh 5-day poll reads "5d left" rather than "4d 23h left"
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h left`;

  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours ? `${days}d ${remHours}h left` : `${days}d left`;
}
