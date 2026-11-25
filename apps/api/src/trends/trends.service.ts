import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LinkSafetyService } from '../safety/link-safety.service';
import { ModerationService, ModerationTier } from '../moderation/moderation.service';
import { CreateTrendDto, UpdateTrendDto } from './dto/trend.dto';
import {
  CreateTrendCommentDto,
  UpdateTrendCommentDto,
} from './dto/trend-comment.dto';
import {
  TREND_CATEGORIES,
  TREND_CATEGORY_KEYS,
  trendCategory,
} from './trend-categories';
import { TREND_SEEDS } from './trend-seed';

const DAY = 24 * 60 * 60 * 1000;
const REFRESH_EVERY = 6 * 60 * 60 * 1000;

interface FeedItem {
  title: string;
  link: string;
  description: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: Date;
}

/**
 * "Trends for you" in Explore.
 *
 * Editorial pieces are stored in the database so the team can write in the
 * Ease & Bloom voice. A gentle background refresh tops each category up from
 * Google News when a category has fewer than five fresh stories, always
 * keeping the source name and a link to the original. Publisher photos are
 * never hotlinked: every story shows a licensed, credited Unsplash image (or
 * the team's own upload), so there is no copyright risk.
 */
@Injectable()
export class TrendsService implements OnModuleInit {
  private readonly logger = new Logger(TrendsService.name);
  private refreshing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly links: LinkSafetyService,
    private readonly moderation: ModerationService,
  ) {}

  onModuleInit() {
    // Production does not run the seed script, so make sure the curated
    // stories exist before the first refresh. Existing rows are never touched,
    // which keeps any edits the team makes in the admin API.
    void this.ensureEditorialSeeds().catch((err: any) =>
      this.logger.warn(`Editorial trend seeds skipped: ${err?.message || err}`),
    );

    if (process.env.TRENDS_AUTO_REFRESH === 'false') return;
    // Let the API finish starting, then refresh quietly in the background.
    setTimeout(() => void this.refreshFromFeeds(), 25_000);
    const timer = setInterval(() => void this.refreshFromFeeds(), REFRESH_EVERY);
    // Never keep a dev process alive just for this timer
    (timer as any).unref?.();
  }

  categories() {
    return TREND_CATEGORIES;
  }

  /**
   * Create the curated stories that are missing. `skipDuplicates` is on
   * purpose: if the team has edited a seed through the admin API, a restart
   * must never overwrite their work.
   */
  async ensureEditorialSeeds() {
    const data: Array<{
      slug: string;
      category: string;
      title: string;
      summary: string;
      imageUrl: string;
      imageCredit: string;
      imageCreditUrl: string;
      publishedAt: Date;
      status: string;
    }> = [];
    let order = 0;
    for (const group of TREND_SEEDS) {
      let itemIndex = 0;
      for (const item of group.items) {
        data.push({
          slug: item.slug,
          category: group.category,
          title: item.title,
          summary: item.summary,
          imageUrl: group.images?.[itemIndex] || group.image,
          imageCredit: 'Unsplash',
          imageCreditUrl: 'https://unsplash.com',
          publishedAt: new Date(Date.now() - order * 60 * 60 * 1000),
          status: 'published',
        });
        order += 1;
        itemIndex += 1;
      }
    }

    // One quick insert; existing rows are skipped, so edits made through the
    // admin API are never overwritten.
    const result = await this.prisma.trend.createMany({ data, skipDuplicates: true });
    if (result.count > 0) {
      this.logger.log(`Seeded ${result.count} editorial Explore trends.`);
    }
    return { created: result.count };
  }

  /** One story from every category, in the order the tabs are shown. */
  async getForYou() {
    const rows = await Promise.all(
      TREND_CATEGORIES.map((meta) =>
        this.prisma.trend.findFirst({
          where: { category: meta.key, status: 'published' },
          orderBy: [{ isFeatured: 'desc' }, { publishedAt: 'desc' }],
          include: { _count: { select: { comments: { where: { status: 'visible' } } } } },
        }),
      ),
    );
    return rows.filter(Boolean).map((row) => this.formatTrend(row));
  }

  /** The latest five (or `limit`) stories for one tab. */
  async listByCategory(category: string, limit = 5) {
    if (!TREND_CATEGORY_KEYS.includes(category)) {
      throw new BadRequestException('That trend category does not exist.');
    }
    const take = Math.min(Math.max(Number(limit) || 5, 1), 20);
    const rows = await this.prisma.trend.findMany({
      where: { category, status: 'published' },
      orderBy: [{ isFeatured: 'desc' }, { publishedAt: 'desc' }],
      take,
      include: { _count: { select: { comments: { where: { status: 'visible' } } } } },
    });
    return rows.map((row) => this.formatTrend(row));
  }

  async getById(id: string) {
    const trend = await this.prisma.trend.findFirst({
      where: {
        status: 'published',
        OR: [{ id }, { slug: id }],
      },
      include: { _count: { select: { comments: { where: { status: 'visible' } } } } },
    });
    if (!trend) throw new NotFoundException('That trend is not available.');
    return this.formatTrend(trend);
  }

  async getComments(trendId: string, viewerId?: string) {
    const trend = await this.prisma.trend.findUnique({
      where: { id: trendId },
      select: { id: true },
    });
    if (!trend) throw new NotFoundException('That trend is not available.');

    const comments = await this.prisma.trendComment.findMany({
      where: { trendId, status: 'visible' },
      orderBy: { createdAt: 'asc' },
      include: {
        author: { select: { id: true, quizVerified: true, profile: true } },
      },
    });

    const formatted = comments.map((c) => this.formatComment(c, viewerId));
    const topLevel: any[] = [];
    const replies: Record<string, any[]> = {};
    for (const c of formatted) {
      if (c.parentCommentId) {
        (replies[c.parentCommentId] ||= []).push(c);
      } else {
        topLevel.push(c);
      }
    }
    return topLevel.map((c) => ({ ...c, replies: replies[c.id] || [] }));
  }

  async createComment(trendId: string, userId: string, dto: CreateTrendCommentDto) {
    const trend = await this.prisma.trend.findFirst({
      where: { id: trendId, status: 'published' },
      select: { id: true },
    });
    if (!trend) throw new NotFoundException('That trend is not available.');

    const content = (dto.content || '').trim();
    const mediaUrl = dto.mediaUrl?.trim() || null;
    if (!content && !mediaUrl) {
      throw new BadRequestException('Write a comment or attach a photo first.');
    }
    if (content) await this.links.assertSafe(content, userId, 'comment');

    if (dto.parentCommentId) {
      const parent = await this.prisma.trendComment.findUnique({
        where: { id: dto.parentCommentId },
        select: { trendId: true },
      });
      if (!parent || parent.trendId !== trendId) {
        throw new NotFoundException('That comment is not part of this trend.');
      }
    }

    // The same safety classifier as community replies. Tier 1 stays hidden
    // until a moderator looks; gentle flags stay visible.
    const moderation = content ? this.moderation.evaluateContent(content) : null;
    const hidden = moderation?.tier === ModerationTier.TIER_1_AUTO_HIDE;

    const comment = await this.prisma.trendComment.create({
      data: {
        trendId,
        authorId: userId,
        parentCommentId: dto.parentCommentId || null,
        content,
        mediaUrl,
        status: hidden ? 'under_review' : 'visible',
      },
      include: {
        author: { select: { id: true, quizVerified: true, profile: true } },
      },
    });

    return {
      ...this.formatComment(comment, userId),
      hiddenForReview: hidden,
    };
  }

  async updateComment(commentId: string, userId: string, dto: UpdateTrendCommentDto) {
    const comment = await this.prisma.trendComment.findUnique({
      where: { id: commentId },
    });
    if (!comment || comment.status === 'deleted') {
      throw new NotFoundException('That comment is not available.');
    }
    if (comment.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own comment.');
    }

    await this.links.assertSafe(dto.content, userId, 'comment');
    const moderation = this.moderation.evaluateContent(dto.content);
    const hidden = moderation.tier === ModerationTier.TIER_1_AUTO_HIDE;

    const updated = await this.prisma.trendComment.update({
      where: { id: commentId },
      data: {
        content: dto.content,
        editedAt: new Date(),
        ...(hidden ? { status: 'under_review' } : {}),
      },
      include: {
        author: { select: { id: true, quizVerified: true, profile: true } },
      },
    });

    return { ...this.formatComment(updated, userId), hiddenForReview: hidden };
  }

  // ---------------------------------------------------------------------------
  // Team/editorial endpoints (API only; the admin screen is managed separately)
  // ---------------------------------------------------------------------------

  async adminCreate(dto: CreateTrendDto) {
    const slug = await this.uniqueSlug(dto.slug || this.slugify(dto.title));
    const trend = await this.prisma.trend.create({
      data: {
        slug,
        category: dto.category,
        title: dto.title,
        summary: dto.summary,
        imageUrl: dto.imageUrl || null,
        imageCredit: dto.imageCredit || null,
        imageCreditUrl: dto.imageCreditUrl || null,
        sourceName: dto.sourceName || null,
        sourceUrl: dto.sourceUrl || null,
        sourcePublishedAt: dto.sourcePublishedAt ? new Date(dto.sourcePublishedAt) : null,
        publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : new Date(),
        status: dto.status || 'published',
        isFeatured: Boolean(dto.isFeatured),
      },
      include: { _count: { select: { comments: { where: { status: 'visible' } } } } },
    });
    return this.formatTrend(trend);
  }

  async adminUpdate(id: string, dto: UpdateTrendDto) {
    const existing = await this.prisma.trend.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('That trend is not available.');

    const trend = await this.prisma.trend.update({
      where: { id },
      data: {
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.summary !== undefined ? { summary: dto.summary } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl || null } : {}),
        ...(dto.imageCredit !== undefined ? { imageCredit: dto.imageCredit || null } : {}),
        ...(dto.imageCreditUrl !== undefined ? { imageCreditUrl: dto.imageCreditUrl || null } : {}),
        ...(dto.sourceName !== undefined ? { sourceName: dto.sourceName || null } : {}),
        ...(dto.sourceUrl !== undefined ? { sourceUrl: dto.sourceUrl || null } : {}),
        ...(dto.sourcePublishedAt !== undefined
          ? { sourcePublishedAt: dto.sourcePublishedAt ? new Date(dto.sourcePublishedAt) : null }
          : {}),
        ...(dto.publishedAt !== undefined ? { publishedAt: new Date(dto.publishedAt) } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
      },
      include: { _count: { select: { comments: { where: { status: 'visible' } } } } },
    });
    return this.formatTrend(trend);
  }

  async adminDelete(id: string) {
    const existing = await this.prisma.trend.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('That trend is not available.');
    await this.prisma.trend.update({ where: { id }, data: { status: 'hidden' } });
    return { hidden: true };
  }

  /** Fill any category that has fewer than five stories from the last day. */
  async refreshFromFeeds(force = false) {
    if (this.refreshing) return { skipped: true, created: 0 };
    this.refreshing = true;
    let created = 0;
    try {
      // Keep the table tidy: auto-ingested stories fade out after 10 days.
      // Editorial pieces (no sourceUrl) are never pruned.
      await this.prisma.trend
        .deleteMany({
          where: {
            sourceUrl: { not: null },
            publishedAt: { lt: new Date(Date.now() - 10 * DAY) },
          },
        })
        .catch((err: any) =>
          this.logger.warn(`Trend cleanup skipped: ${err?.message || err}`),
        );

      for (const meta of TREND_CATEGORIES) {
        try {
          const fresh = await this.prisma.trend.count({
            where: {
              category: meta.key,
              status: 'published',
              publishedAt: { gte: new Date(Date.now() - DAY) },
            },
          });
          if (!force && fresh >= 5) continue;

          const items = await this.fetchGoogleNews(meta.feedQuery);
          let imageIndex = 0;
          for (const item of items.slice(0, 8)) {
            const exists = await this.prisma.trend.findUnique({
              where: { sourceUrl: item.link },
              select: { id: true },
            });
            if (exists) continue;

            const excerpt = await this.articleDescription(item.link);
            const title = item.title || 'What everyone is talking about today';
            const summary = this.writeSummary(title, excerpt, item.sourceName);
            const fallbackImage =
              meta.fallbackImages[imageIndex % meta.fallbackImages.length] ||
              meta.fallbackImages[0];
            imageIndex += 1;
            await this.prisma.trend.create({
              data: {
                slug: await this.uniqueSlug(this.slugify(title)),
                category: meta.key,
                title: title.slice(0, 180),
                summary,
                // Never hotlink a publisher's photo (copyright). Use the
                // category's licensed Unsplash images, credited in the app.
                imageUrl: fallbackImage,
                imageCredit: 'Unsplash',
                imageCreditUrl: 'https://unsplash.com',
                sourceName: item.sourceName || null,
                sourceUrl: item.link,
                sourcePublishedAt: item.publishedAt,
                publishedAt: new Date(),
                status: 'published',
              },
            });
            created += 1;
          }
        } catch (err: any) {
          this.logger.warn(`Trend refresh skipped ${meta.key}: ${err?.message || err}`);
        }
      }
    } finally {
      this.refreshing = false;
    }
    return { skipped: false, created };
  }

  // ---------------------------------------------------------------------------

  private formatTrend(trend: any) {
    const meta = trendCategory(trend.category);
    return {
      id: trend.id,
      slug: trend.slug,
      category: trend.category,
      categoryLabel: meta.label,
      categoryEmoji: meta.emoji,
      categoryAccent: meta.accent,
      title: trend.title,
      summary: trend.summary,
      imageUrl: trend.imageUrl,
      imageCredit: trend.imageCredit,
      imageCreditUrl: trend.imageCreditUrl,
      sourceName: trend.sourceName,
      sourceUrl: trend.sourceUrl,
      sourcePublishedAt: trend.sourcePublishedAt,
      publishedAt: trend.publishedAt,
      isFeatured: trend.isFeatured,
      commentsCount: trend._count?.comments ?? 0,
    };
  }

  private formatComment(comment: any, currentUserId?: string) {
    return {
      id: comment.id,
      trendId: comment.trendId,
      parentCommentId: comment.parentCommentId,
      content: comment.content,
      mediaUrl: comment.mediaUrl,
      isMine: Boolean(currentUserId && comment.authorId === currentUserId),
      editedAt: comment.editedAt ?? null,
      createdAt: comment.createdAt,
      author: {
        id: comment.author?.id,
        displayName: comment.author?.profile?.displayName || 'Sister',
        username: comment.author?.profile?.username || 'sister',
        avatarUrl: comment.author?.profile?.avatarUrl,
        quizVerified: comment.author?.quizVerified ?? false,
      },
    };
  }

  private slugify(title: string) {
    const base = title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70);
    return base || `trend-${Date.now().toString(36)}`;
  }

  private async uniqueSlug(base: string) {
    let slug = base;
    let n = 2;
    while (await this.prisma.trend.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${base}-${n}`;
      n += 1;
    }
    return slug;
  }

  private writeSummary(title: string, excerpt: string, sourceName: string) {
    const source = sourceName || 'the original source';
    const clean = excerpt.replace(/\s+/g, ' ').trim();
    if (clean && clean.length > 60) {
      const short = clean.length > 300 ? `${clean.slice(0, 297)}…` : clean;
      return `${short}\n\nRead the full story at ${source}, then tell us what you think, Bloomer — we always love hearing your take.`;
    }
    return `${title}. This is the story catching our eye today, and ${source} has the full picture. Take a look, then tell us what you think, Bloomer — we always love hearing your take.`;
  }

  private async fetchGoogleNews(query: string): Promise<FeedItem[]> {
    if (!query) return [];
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
      query,
    )}&hl=en-NG&gl=NG&ceid=NG:en`;
    const xml = await this.fetchText(url, 8000);
    const blocks = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
    const items: FeedItem[] = [];
    for (const block of blocks) {
      const rawTitle = this.tag(block, 'title');
      const link = this.tag(block, 'link');
      if (!rawTitle || !link) continue;
      const sourceBlock = block.match(/<source[^>]*url=["']([^"']+)["'][^>]*>([\s\S]*?)<\/source>/i);
      const sourceName = sourceBlock ? this.decode(sourceBlock[2]) : '';
      const sourceUrl = sourceBlock ? sourceBlock[1] : '';
      const title = sourceName && rawTitle.endsWith(` - ${sourceName}`)
        ? rawTitle.slice(0, -(sourceName.length + 3))
        : rawTitle;
      const description = this.decode(this.tag(block, 'description'));
      const dateText = this.tag(block, 'pubDate');
      const publishedAt = dateText ? new Date(dateText) : new Date();
      items.push({
        title: title.trim(),
        link: link.trim(),
        description,
        sourceName: sourceName.trim(),
        sourceUrl: sourceUrl.trim(),
        publishedAt: Number.isNaN(publishedAt.getTime()) ? new Date() : publishedAt,
      });
    }
    return items;
  }

  /** A short, attributed excerpt from the article itself (best effort). */
  private async articleDescription(url: string): Promise<string> {
    try {
      const html = await this.fetchText(url, 5000);
      const patterns = [
        /<meta[^>]+(?:property|name)=["'](?:og:description|twitter:description|description)["'][^>]*content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:description|twitter:description|description)["']/i,
      ];
      for (const pattern of patterns) {
        const match = html.match(pattern);
        if (match?.[1]) return this.decode(match[1]).slice(0, 300);
      }
    } catch {
      // Publishers block bots all the time; the headline still works as a trend.
    }
    return '';
  }

  private async fetchText(url: string, timeoutMs: number): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await (globalThis as any).fetch(url, {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'EaseAndBloom/1.0 (+https://easeandbloom.org)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }

  private tag(block: string, name: string): string {
    const match = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'));
    return match ? this.decode(match[1]) : '';
  }

  private decode(value: string): string {
    return value
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
      .replace(/\s+/g, ' ')
      .trim();
  }
}
