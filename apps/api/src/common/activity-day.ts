/** Lagos is UTC+1 all year (no daylight saving), so a fixed offset is exact. */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

/** The Lagos calendar day for a moment, as "YYYY-MM-DD". */
export function lagosDay(date: Date = new Date()): string {
  return new Date(date.getTime() + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
}

/** The Lagos calendar day `daysAgo` days before today, as "YYYY-MM-DD". */
export function lagosDayAgo(daysAgo: number, from: Date = new Date()): string {
  return lagosDay(new Date(from.getTime() - daysAgo * 24 * 60 * 60 * 1000));
}
