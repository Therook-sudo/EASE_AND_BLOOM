/**
 * Small in-memory rate limiter (the API runs as a single instance).
 * hit() records an attempt and says whether it's still within the limit.
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  hit(key: string): boolean {
    const now = Date.now();
    const recent = (this.hits.get(key) || []).filter((t) => now - t < this.windowMs);
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 10000) this.prune(now);
    return recent.length <= this.max;
  }

  reset(key: string) {
    this.hits.delete(key);
  }

  private prune(now: number) {
    for (const [key, times] of this.hits) {
      if (times.every((t) => now - t >= this.windowMs)) this.hits.delete(key);
    }
  }
}

/** The visitor's IP. In production nginx sets X-Real-IP (and the API is only reachable through nginx). */
export function clientIp(req: any): string {
  const real = req?.headers?.['x-real-ip'];
  return (typeof real === 'string' && real) || req?.socket?.remoteAddress || 'unknown';
}
