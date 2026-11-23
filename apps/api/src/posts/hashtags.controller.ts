import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

export interface TrendingHashtag {
  name: string;
  slug: string;
  score: number;
  postsCount: number;
  likesCount: number;
  /** hot = big engagement burst, rising = gaining fast vs last week, steady otherwise */
  trend: 'hot' | 'rising' | 'steady';
}

/**
 * Trending Hashtag Engine (X/Twitter-style)
 *
 * Score per hashtag over a 7-day window:
 *   engagement(post) = 1 + likes*2 + comments*3   (replies move talks; likes move love)
 *   decay(age)       = 0.5 ^ (ageHours / 24)      (half-life: 1 day — fresh beats old)
 *   score(tag)       = Σ engagement × decay
 *
 * A tag is "hot" when absolute score is high, "rising" when it dominates
 * what it earned in the previous week, else "steady". Ranked purely by score —
 * nothing is hardcoded; a hashtag trends only through real usage.
 */
@ApiTags('Trending Hashtags')
@Controller('hashtags')
export class HashtagsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('trending')
  @ApiOperation({ summary: 'The hashtags the community is loving this week' })
  async getTrending(): Promise<{ items: TrendingHashtag[] }> {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const since = new Date(now - 7 * DAY_MS);
    const previousSince = new Date(now - 14 * DAY_MS);

    const [currentPosts, previousPosts] = await Promise.all([
      this.prisma.post.findMany({
        where: { status: 'published', OR: [{ communityId: null }, { community: { keepPostsInside: false } }], createdAt: { gte: since } },
        select: {
          likesCount: true,
          commentsCount: true,
          hugsCount: true,
          createdAt: true,
          tags: { include: { tag: { select: { name: true, slug: true } } } },
        },
      }),
      this.prisma.post.findMany({
        where: { status: 'published', OR: [{ communityId: null }, { community: { keepPostsInside: false } }], createdAt: { gte: previousSince, lt: since } },
        select: {
          likesCount: true,
          commentsCount: true,
          hugsCount: true,
          createdAt: true,
          tags: { include: { tag: { select: { slug: true } } } },
        },
      }),
    ]);

    const engagement = (p: any) => 1 + (p.likesCount || 0) * 2 + (p.commentsCount || 0) * 3 + (p.hugsCount || 0);
    const decayOf = (date: Date) => {
      const hoursAgo = Math.max(0, (now - new Date(date).getTime()) / (60 * 60 * 1000));
      return Math.pow(0.5, hoursAgo / 24);
    };

    const agg = new Map<
      string,
      { name: string; slug: string; score: number; posts: number; likes: number }
    >();
    const previousScores = new Map<string, number>();

    for (const post of currentPosts) {
      const points = engagement(post) * decayOf(post.createdAt);
      for (const relation of post.tags) {
        const tag = relation.tag;
        if (!tag) continue;
        const key = tag.slug;
        const entry =
          agg.get(key) || { name: tag.name, slug: key, score: 0, posts: 0, likes: 0 };
        entry.score += points;
        entry.posts += 1;
        entry.likes += post.likesCount || 0;
        agg.set(key, entry);
      }
    }

    for (const post of previousPosts) {
      for (const relation of post.tags) {
        const key = relation.tag?.slug;
        if (!key) continue;
        previousScores.set(key, (previousScores.get(key) || 0) + engagement(post) * decayOf(post.createdAt));
      }
    }

    const items: TrendingHashtag[] = [...agg.values()]
      .filter((t) => t.posts >= 1)
      .map((t) => {
        const prev = previousScores.get(t.slug) || 0;
        let trend: TrendingHashtag['trend'] = 'steady';
        if (t.score >= 40) trend = 'hot';
        else if (prev > 0 && t.score > prev * 1.5) trend = 'rising';
        else if (prev === 0 && t.posts >= 2) trend = 'rising';
        return {
          name: t.name,
          slug: t.slug,
          score: Math.round(t.score * 10) / 10,
          postsCount: t.posts,
          likesCount: t.likes,
          trend,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);

    return { items };
  }
}
