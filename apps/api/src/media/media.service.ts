import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DATA_URL = /^data:([\w.+-]+\/[\w.+-]+)(?:;[\w.+-]+=[\w.+-]+)*;base64,([A-Za-z0-9+/=]+)$/i;

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/aac': 'aac',
};

/** Keep recently served files in memory so popular photos don't hit the database. */
const CACHE_LIMIT_BYTES = 64 * 1024 * 1024;

/**
 * Inline photos and voice notes ("data:..." URLs) used to be stored inside
 * posts, messages and profiles. Every feed load then pulled megabytes out of
 * the database, which made the app slow and used up the Supabase data
 * allowance. This moves them into their own table and replaces them with a
 * short link that phones download once and cache.
 */
@Injectable()
export class MediaService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MediaService.name);
  private readonly cache = new Map<string, { mimeType: string; data: Buffer }>();
  private cacheBytes = 0;

  constructor(private readonly prisma: PrismaService) {}

  /** Where stored files are served from, e.g. https://app.easeandbloom.org/api/media/ */
  private baseUrl() {
    const app = (process.env.APP_PUBLIC_URL || '').replace(/\/$/, '');
    if (app) return `${app}/api/media/`;
    return `http://localhost:${process.env.PORT || 4000}/api/media/`;
  }

  /** Turn an inline data URL into a stored file link. Anything else is returned unchanged. */
  async externalize<T extends string | null | undefined>(url: T): Promise<T | string> {
    if (!url || !url.startsWith('data:')) return url;
    const match = url.match(DATA_URL);
    if (!match) return url;
    const mimeType = match[1].toLowerCase();
    const data = Buffer.from(match[2], 'base64');
    const blob = await this.prisma.mediaBlob.create({
      data: { mimeType, size: data.length, data },
      select: { id: true },
    });
    const ext = EXTENSIONS[mimeType] || mimeType.split('/')[1]?.replace(/[^a-z0-9]/g, '') || 'bin';
    return `${this.baseUrl()}${blob.id}.${ext}`;
  }

  async externalizeAll(urls: string[] | null | undefined): Promise<string[]> {
    if (!urls) return [];
    return Promise.all(urls.map((u) => this.externalize(u) as Promise<string>));
  }

  /** The stored file, from memory when possible. */
  async get(id: string): Promise<{ mimeType: string; data: Buffer } | null> {
    const hit = this.cache.get(id);
    if (hit) {
      // Refresh its place so the least recently used file is dropped first
      this.cache.delete(id);
      this.cache.set(id, hit);
      return hit;
    }
    const row = await this.prisma.mediaBlob.findUnique({
      where: { id },
      select: { mimeType: true, data: true },
    });
    if (!row) return null;
    const file = { mimeType: row.mimeType, data: Buffer.from(row.data) };
    if (file.data.length < CACHE_LIMIT_BYTES / 4) {
      this.cache.set(id, file);
      this.cacheBytes += file.data.length;
      while (this.cacheBytes > CACHE_LIMIT_BYTES) {
        const oldest = this.cache.keys().next().value as string | undefined;
        if (!oldest) break;
        this.cacheBytes -= this.cache.get(oldest)!.data.length;
        this.cache.delete(oldest);
      }
    }
    return file;
  }

  /** One-time cleanup of inline media already in the database. Runs in the background. */
  onApplicationBootstrap() {
    this.moveExistingInlineMedia().catch((err) =>
      this.logger.error(`Moving inline media failed: ${err?.message || err}`),
    );
  }

  private async moveExistingInlineMedia() {
    let moved = 0;

    // Posts: look up ids first so only affected rows are read in full
    const posts = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Post" WHERE EXISTS (SELECT 1 FROM unnest("mediaUrls") AS u WHERE u LIKE 'data:%')`;
    for (const { id } of posts) {
      const post = await this.prisma.post.findUnique({ where: { id }, select: { mediaUrls: true } });
      if (!post) continue;
      // Raw update so the post doesn't look freshly changed
      const urls = await this.externalizeAll(post.mediaUrls);
      await this.prisma.$executeRaw`UPDATE "Post" SET "mediaUrls" = ${urls} WHERE id = ${id}`;
      moved++;
    }

    const messages = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Message" WHERE "mediaUrl" LIKE 'data:%'`;
    for (const { id } of messages) {
      const msg = await this.prisma.message.findUnique({ where: { id }, select: { mediaUrl: true } });
      if (!msg?.mediaUrl) continue;
      await this.prisma.message.update({ where: { id }, data: { mediaUrl: await this.externalize(msg.mediaUrl) } });
      moved++;
    }

    const profiles = await this.prisma.$queryRaw<Array<{ userId: string }>>`
      SELECT "userId" FROM "Profile" WHERE "avatarUrl" LIKE 'data:%' OR "headerUrl" LIKE 'data:%'`;
    for (const { userId } of profiles) {
      const p = await this.prisma.profile.findUnique({
        where: { userId },
        select: { avatarUrl: true, headerUrl: true },
      });
      if (!p) continue;
      await this.prisma.profile.update({
        where: { userId },
        data: {
          avatarUrl: (await this.externalize(p.avatarUrl)) as string | null,
          headerUrl: (await this.externalize(p.headerUrl)) as string | null,
        },
      });
      moved++;
    }

    if (moved) this.logger.log(`Moved inline media out of ${moved} post(s), message(s) and profile(s).`);
  }
}
