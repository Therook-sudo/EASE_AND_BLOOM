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
  MERGED_CATEGORIES,
  TREND_CATEGORIES,
  TREND_CATEGORY_KEYS,
  trendCategory,
} from './trend-categories';
import { TREND_SEEDS } from './trend-seed';
import { EDITORIAL_BATCH } from './trend-editorial-batch';
import { TrendWriterService } from './trend-writer.service';
import { SafetyService } from '../safety/safety.service';

const DAY = 24 * 60 * 60 * 1000;
/** How often to check whether today's stories still need writing */
const CHECK_EVERY = 60 * 60 * 1000;
/** New stories each category gets per day (at least five) */
const STORIES_PER_DAY = 6;

/** Today's date in Lagos, e.g. "2026-11-25" (a new set of stories starts at Lagos midnight) */
export function lagosDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(date);
}

/**
 * "Trends" in Explore.
 *
 * Every day each category gets six original stories in the Ease & Bloom voice,
 * written by TrendWriterService from that day's news (at least one Nigerian
 * story when there is Nigerian news). Stories credit their outlets by name only;
 * members are never sent to other websites. Photos are freely licensed and
 * credited to their creators. Without ANTHROPIC_API_KEY nothing is written
 * (never filler); the team can still add stories through the admin API.
 */
@Injectable()
export class TrendsService implements OnModuleInit {
  private readonly logger = new Logger(TrendsService.name);
  private refreshing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly links: LinkSafetyService,
    private readonly moderation: ModerationService,
    private readonly writer: TrendWriterService,
    private readonly safety: SafetyService,
  ) {}

  onModuleInit() {
    // Production does not run the seed script, so make sure the curated
    // stories exist before the first refresh. Existing rows are never touched,
    // which keeps any edits the team makes in the admin API.
    void this.ensureEditorialSeeds()
      .then(() => this.tidyOldStories())
      .then(() => this.ensureEditorialBatch())
      .catch((err: any) => this.logger.warn(`Editorial trend seeds skipped: ${err?.message || err}`));

    if (process.env.TRENDS_AUTO_REFRESH === 'false') return;
    if (!this.writer.enabled) {
      this.logger.warn('Explore stories are not being written: ANTHROPIC_API_KEY is not set.');
      return;
    }
    // Let the API finish starting, then check hourly whether today's stories need writing.
    setTimeout(() => void this.refreshFromFeeds(), 25_000);
    const timer = setInterval(() => void this.refreshFromFeeds(), CHECK_EVERY);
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
          category: MERGED_CATEGORIES[group.category] || group.category,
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

  /**
   * Old tabs were merged into new ones, and the old Google News items had no
   * real story (only a generic description). Move the merged tabs and hide the
   * filler. Safe to run on every start.
   */
  async tidyOldStories() {
    for (const [from, to] of Object.entries(MERGED_CATEGORIES)) {
      await this.prisma.trend.updateMany({ where: { category: from }, data: { category: to } });
    }
    const hidden = await this.prisma.trend.updateMany({
      where: { sourceUrl: { not: null }, aiWritten: false, status: 'published' },
      data: { status: 'hidden' },
    });
    if (hidden.count) this.logger.log(`Hid ${hidden.count} old filler trend stories.`);
  }

  /**
   * Add the team-written stories in trend-editorial-batch.ts that are not in
   * the database yet, each with a credited, openly licensed photo. They count
   * as today's stories, so the automatic writer (when switched on) won't
   * double up, and they fade out after 10 days like written stories.
   */
  async ensureEditorialBatch() {
    const existing = new Set(
      (
        await this.prisma.trend.findMany({
          where: { slug: { in: EDITORIAL_BATCH.map((s) => s.slug) } },
          select: { slug: true },
        })
      ).map((r) => r.slug),
    );
    const missing = EDITORIAL_BATCH.filter((s) => !existing.has(s.slug));
    if (missing.length === 0) return;

    const used = new Set(
      (await this.prisma.trend.findMany({ where: { imageUrl: { not: null } }, select: { imageUrl: true } })).map(
        (r) => r.imageUrl as string,
      ),
    );
    const today = lagosDay();
    const now = Date.now();
    let created = 0;
    for (const [index, item] of missing.entries()) {
      const meta = trendCategory(item.category);
      const image =
        (await this.writer.findImage(item.imageQuery, used).catch(() => null)) ||
        (await this.writer.findImage(meta.fallbackImageQuery, used).catch(() => null));
      if (image) used.add(image.url);
      await this.prisma.trend.create({
        data: {
          slug: item.slug,
          category: item.category,
          title: item.title,
          summary: `${item.story}\n\n${item.question}`,
          imageUrl: image?.url || null,
          imageCredit: image?.credit || null,
          imageCreditUrl: image?.landingUrl || null,
          imageLicense: image?.license || null,
          sourceName: item.sources[0] || null,
          sourceNames: item.sources,
          storyDate: today,
          aiWritten: true,
          // Keep the order in the file: the first story in each tab leads it
          publishedAt: new Date(now - index * 60 * 1000),
          status: 'published',
        },
      });
      created += 1;
    }
    this.logger.log(`Added ${created} team-written Explore stories.`);
    await this.addMissingPhotos(today);
  }

  /** One story from every category (today's first), in the order the tabs are shown. */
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

  /** The latest stories for one tab (today's six first). */
  async listByCategory(rawCategory: string, limit = STORIES_PER_DAY) {
    const category = MERGED_CATEGORIES[rawCategory] || rawCategory;
    if (!TREND_CATEGORY_KEYS.includes(category)) {
      throw new BadRequestException('That trend category does not exist.');
    }
    const take = Math.min(Math.max(Number(limit) || STORIES_PER_DAY, 1), 20);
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

  /**
   * Trend conversations for the home feed: the trends members commented on most
   * recently, each with its latest comment, so the feed leads people to Explore.
   */
  async getActivity(viewerId?: string, limit = 6) {
    if (!viewerId) return [];
    const hidden = await this.safety.hiddenUserIds(viewerId);
    const recent = await this.prisma.trendComment.findMany({
      where: {
        status: 'visible',
        createdAt: { gte: new Date(Date.now() - 3 * DAY) },
        trend: { status: 'published' },
        ...(hidden.length ? { authorId: { notIn: hidden } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 80,
      include: {
        author: { select: { id: true, profile: true } },
        trend: { include: { _count: { select: { comments: { where: { status: 'visible' } } } } } },
      },
    });

    const byTrend = new Map<string, any>();
    for (const c of recent) {
      const entry = byTrend.get(c.trendId);
      if (!entry) {
        byTrend.set(c.trendId, { trend: c.trend, latest: c, people: new Set([c.authorId]) });
      } else {
        entry.people.add(c.authorId);
      }
    }
    return [...byTrend.values()].slice(0, Math.min(Math.max(Number(limit) || 6, 1), 12)).map((e) => ({
      trend: this.formatTrend(e.trend),
      latestComment: {
        id: e.latest.id,
        content: e.latest.content,
        hasPhoto: Boolean(e.latest.mediaUrl),
        createdAt: e.latest.createdAt,
        author: {
          id: e.latest.author?.id,
          displayName: e.latest.author?.profile?.displayName || 'A member',
          username: e.latest.author?.profile?.username || 'member',
          avatarUrl: e.latest.author?.profile?.avatarUrl || null,
        },
      },
      othersTalking: Math.max(0, e.people.size - 1),
    }));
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

  /**
   * Write today's stories for every category that doesn't have them yet.
   * `force` writes a fresh set even if today's are already there.
   */
  async refreshFromFeeds(force = false) {
    if (this.refreshing) return { skipped: true, created: 0 };
    if (!this.writer.enabled) return { skipped: true, created: 0, reason: 'ANTHROPIC_API_KEY is not set' };
    this.refreshing = true;
    let created = 0;
    const today = lagosDay();
    try {
      // Written stories fade out after 10 days. Team-written pieces are never pruned.
      await this.prisma.trend
        .deleteMany({ where: { aiWritten: true, publishedAt: { lt: new Date(Date.now() - 10 * DAY) } } })
        .catch((err: any) => this.logger.warn(`Trend cleanup skipped: ${err?.message || err}`));

      for (const meta of TREND_CATEGORIES) {
        try {
          const todays = await this.prisma.trend.count({
            where: { category: meta.key, storyDate: today, aiWritten: true, status: 'published' },
          });
          if (!force && todays >= STORIES_PER_DAY - 1) continue;
          const wanted = force ? STORIES_PER_DAY : STORIES_PER_DAY - todays;

          // Some sources feed more than one tab, so links and photos are checked across every tab
          const recent = await this.prisma.trend.findMany({
            where: { aiWritten: true, publishedAt: { gte: new Date(Date.now() - 4 * DAY) } },
            select: { title: true, category: true, sourceUrl: true, imageUrl: true },
          });
          const usedLinks = new Set(recent.map((r) => r.sourceUrl).filter(Boolean) as string[]);
          const usedImages = new Set(recent.map((r) => r.imageUrl).filter(Boolean) as string[]);
          const recentTitles = recent.filter((r) => r.category === meta.key).map((r) => r.title);

          const candidates = await this.writer.gather(meta, usedLinks);
          const stories = await this.writer.write(meta, candidates, recentTitles, wanted);

          for (const story of stories) {
            if (usedLinks.has(story.firstLink)) continue;
            const taken = await this.prisma.trend.findUnique({ where: { sourceUrl: story.firstLink }, select: { id: true } });
            if (taken) continue;
            const image =
              (await this.writer.findImage(story.imageQuery || meta.fallbackImageQuery, usedImages)) ||
              (await this.writer.findImage(meta.fallbackImageQuery, usedImages));
            if (image) usedImages.add(image.url);
            usedLinks.add(story.firstLink);
            await this.prisma.trend.create({
              data: {
                slug: await this.uniqueSlug(this.slugify(story.title)),
                category: meta.key,
                title: story.title,
                summary: story.summary,
                imageUrl: image?.url || null,
                imageCredit: image?.credit || null,
                imageCreditUrl: image?.landingUrl || null,
                imageLicense: image?.license || null,
                sourceName: story.sourceNames[0] || null,
                sourceNames: story.sourceNames,
                // Kept privately so the same news isn't written twice; never sent to the app
                sourceUrl: story.firstLink,
                isNigerian: story.isNigerian,
                storyDate: today,
                aiWritten: true,
                publishedAt: new Date(),
                status: 'published',
              },
            });
            created += 1;
          }
          this.logger.log(`Wrote ${stories.length} ${meta.label} stories for ${today}.`);
        } catch (err: any) {
          this.logger.warn(`Trend writing skipped ${meta.key}: ${String(err?.message || err).trim().split('\n').pop()}`);
        }
      }
      await this.addMissingPhotos(today);
    } finally {
      this.refreshing = false;
    }
    return { skipped: false, created };
  }

  /** Photo sites are sometimes slow; try again for today's stories that came out without a photo. */
  private async addMissingPhotos(today: string) {
    const missing = await this.prisma.trend.findMany({
      where: { aiWritten: true, storyDate: today, imageUrl: null, status: 'published' },
      take: 20,
    });
    if (missing.length === 0) return;
    const used = new Set(
      (await this.prisma.trend.findMany({ where: { aiWritten: true, imageUrl: { not: null } }, select: { imageUrl: true } }))
        .map((r) => r.imageUrl as string),
    );
    for (const t of missing) {
      const meta = trendCategory(t.category);
      const image = await this.writer.findImage(meta.fallbackImageQuery, used);
      if (!image) continue;
      used.add(image.url);
      await this.prisma.trend.update({
        where: { id: t.id },
        data: { imageUrl: image.url, imageCredit: image.credit, imageCreditUrl: image.landingUrl || null, imageLicense: image.license },
      });
    }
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
      imageLicense: trend.imageLicense ?? null,
      // Outlets are credited by name only; members are never sent off the app
      sourceNames: trend.sourceNames?.length ? trend.sourceNames : trend.sourceName ? [trend.sourceName] : [],
      isNigerian: Boolean(trend.isNigerian),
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


}
