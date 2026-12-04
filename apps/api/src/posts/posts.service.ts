import { Injectable, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { ReactPostDto } from './dto/react-post.dto';
import { PrismaService } from '../prisma/prisma.service';
import { ModerationService, ModerationTier } from '../moderation/moderation.service';
import { CreatePostDto } from './dto/create-post.dto';
import { FeedQueryDto } from './dto/feed-query.dto';
import { SafetyService } from '../safety/safety.service';
import { LinkSafetyService } from '../safety/link-safety.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MediaService } from '../media/media.service';
import { ChallengeService } from '../challenge/challenge.service';
import { challengeDayFrom, challengePartFrom } from '../challenge/challenge-config';

/** How many posts a signed-out visitor can see before being asked to sign up */
export const GUEST_PREVIEW_LIMIT = 5;

/** Page marker for the feed: the last post's time and id, e.g. "2026-11-30T09:15:00.000Z_ckx..." */
function encodeFeedCursor(createdAt: Date, id: string) {
  return `${createdAt.toISOString()}_${id}`;
}

function decodeFeedCursor(cursor: string): { createdAt: Date; id: string } {
  const split = cursor.indexOf('_');
  const createdAt = new Date(split > 0 ? cursor.slice(0, split) : '');
  const id = split > 0 ? cursor.slice(split + 1) : '';
  if (Number.isNaN(createdAt.getTime()) || !/^[A-Za-z0-9-]{1,64}$/.test(id)) {
    throw new BadRequestException('Invalid feed cursor');
  }
  return { createdAt, id };
}

/** @username mentions: letters, numbers and underscores (matches the username rules). */
const MENTION_PATTERN = /(?:^|[^\w@])@([a-zA-Z0-9_]{2,30})\b/g;

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderationService: ModerationService,
    private readonly safety: SafetyService,
    private readonly links: LinkSafetyService,
    private readonly notifications: NotificationsService,
    private readonly media: MediaService,
    private readonly challenge: ChallengeService,
  ) {}

  async create(userId: string, dto: CreatePostDto) {
    // Stop scam links before anything is saved
    await this.links.assertSafe([dto.content, ...(dto.poll?.options || [])].filter(Boolean).join('\n'), userId, 'post');

    // 1. Process tags + hashtags (find or create).
    //    Tags may come from the composer, AND hashtags are derived from the
    //    post text itself — "#MentalHealth" in a post is a real hashtag.
    const incoming: string[] = [...(dto.tags || dto.tagNames || [])];
    if (dto.topic) incoming.push(dto.topic);

    // Parse hashtags out of the content: #word, #word-2, #word_3
    const hashtagMatches = (dto.content || '').match(/#[a-zA-Z][a-zA-Z0-9_-]{1,30}/g) || [];
    for (const raw of hashtagMatches) {
      incoming.push(raw.replace(/^#/, ''));
    }

    // De-duplicate case-insensitively; NO hardcoded default tag anymore.
    const seen = new Set<string>();
    const incomingTags = incoming.filter((t) => {
      const key = t.toLowerCase().trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const tagConnects: { tagId: string }[] = [];
    if (incomingTags.length > 0) {
      for (const tagName of incomingTags) {
        const cleanName = tagName.replace(/^#/, '').trim();
        const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '-');
        
        let tag = await this.prisma.tag.findUnique({ where: { slug } });
        if (!tag) {
          tag = await this.prisma.tag.create({
            data: {
              name: cleanName,
              slug,
              description: `Community discussions tagged with #${cleanName}`,
            },
          });
        }
        tagConnects.push({ tagId: tag.id });
      }
    }

    // 2. Initial Post Creation (communityId only allowed when the member belongs)
    let communityId: string | null = null;
    if (dto.communityId) {
      const membership = await this.prisma.communityMembership.findUnique({
        where: { communityId_userId: { communityId: dto.communityId, userId } },
      });
      if (membership) {
        communityId = dto.communityId;
      }
    }

    const post = await this.prisma.post.create({
      data: {
        authorId: userId,
        content: dto.content,
        isAnonymous: dto.isAnonymous ?? false,
        contentWarning: dto.contentWarning || null,
        // Inline photos/voice notes are stored separately so the feed stays small
        mediaUrls: await this.media.externalizeAll(dto.mediaUrls),
        status: 'published',
        communityId,
        // Only a post written from the challenge, on that same day, counts for the challenge
        challengeDay: challengeDayFrom(dto.challengeDay),
        challengePart: challengePartFrom(dto.challengeDay, dto.challengePart),
        tags: {
          create: tagConnects.map((t) => ({ tagId: t.tagId })),
        },
        poll: dto.poll
          ? {
              create: {
                question: dto.poll.question,
                // 1 hour to 5 days; defaults to 1 day (DTO validates, this is a safety net)
                expiresAt: new Date(
                  Date.now() +
                    Math.min(Math.max(Math.round(dto.poll.durationHours || 24), 1), 120) *
                      60 * 60 * 1000,
                ),
                options: {
                  create: dto.poll.options.map((optText, index) => ({
                    optionText: optText,
                    orderIndex: index,
                  })),
                },
              },
            }
          : undefined,
      },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            profile: true,
          },
        },
        tags: {
          include: { tag: true },
        },
        poll: {
          include: {
            options: {
              orderBy: { orderIndex: 'asc' },
            },
          },
        },
        communityNotes: {
          where: { status: 'CURRENTLY_RATED_HELPFUL' },
          include: { ratings: true },
        },
      },
    });

    // 3. Evaluate content through 2-Stage Moderation & Crisis Routing Pipeline
    const moderation = await this.moderationService.processPostModeration(post, dto.content, userId);

    // 4. Tell sisters she tagged (never for anonymous posts, and never for
    //    posts that moderation has paused).
    if (moderation.tier !== ModerationTier.TIER_1_AUTO_HIDE) {
      await this.notifyMentions(post, userId, dto.content || '');
    }

    // December Challenge: did this post complete today's task?
    this.challenge.onActivity(userId);

    return this.formatPostForClient(post, userId);
  }

  /** Unique @usernames written in a post, lowercased. */
  private extractMentionedUsernames(content: string): string[] {
    const names = new Set<string>();
    for (const match of content.matchAll(MENTION_PATTERN)) {
      names.add(match[1].toLowerCase());
    }
    return [...names];
  }

  /**
   * Notify sisters tagged with @username. Anonymous posts never send mention
   * notifications (that would reveal the author). In a community, only members
   * of that community are notified, so the conversation stays inside it.
   */
  private async notifyMentions(
    post: { id: string; communityId: string | null; isAnonymous: boolean },
    actorId: string,
    content: string,
    exclude: Set<string> = new Set(),
  ): Promise<void> {
    if (post.isAnonymous) return;
    await this.deliverMentionNotifications(post.id, post.communityId, actorId, content, exclude);
  }

  /** Shared by posts and replies: resolve @usernames to members and notify them. */
  private async deliverMentionNotifications(
    postId: string,
    communityId: string | null,
    actorId: string,
    content: string,
    exclude: Set<string> = new Set(),
  ): Promise<void> {
    const usernames = this.extractMentionedUsernames(content);
    if (usernames.length === 0) return;

    const [blocked, mentioned] = await Promise.all([
      this.safety.blockedUserIds(actorId),
      this.prisma.user.findMany({
        where: {
          isSuspended: false,
          profile: { is: { username: { in: usernames } } },
        },
        select: { id: true },
      }),
    ]);

    let recipientIds = mentioned
      .map((u) => u.id)
      .filter((id) => id !== actorId && !blocked.includes(id) && !exclude.has(id));

    if (communityId && recipientIds.length > 0) {
      const members = await this.prisma.communityMembership.findMany({
        where: { communityId, userId: { in: recipientIds } },
        select: { userId: true },
      });
      recipientIds = members.map((m) => m.userId);
    }

    await Promise.all(
      recipientIds.map((recipientId) =>
        this.notifications.notify({
          recipientId,
          actorId,
          eventType: 'mention',
          // Always link to the post, so tapping a mention in a reply still
          // opens the conversation it belongs to.
          entityType: 'post',
          entityId: postId,
        }),
      ),
    );
  }

  async getFeed(query: FeedQueryDto, currentUserId?: string) {
    // Signed-out visitors get a short preview, with no "load more"
    const isGuest = !currentUserId;
    if (isGuest && query.cursor) return { items: [], nextCursor: null, guestPreview: true };
    const limit = isGuest ? Math.min(query.limit || 20, GUEST_PREVIEW_LIMIT) : query.limit || 20;
    const trending = query.sort === 'trending';

    const whereClause: any = {
      status: 'published',
    };

    if (trending) {
      // Explore: engagement-led discovery over the last 7 days
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      whereClause.createdAt = { gte: weekAgo };
    }

    if (query.tag && query.tag !== 'all') {
      const cleanTag = query.tag.toLowerCase().replace(/^#/, '');
      whereClause.tags = {
        some: {
          tag: {
            slug: cleanTag,
          },
        },
      };
    }

    // Hide people she blocked or muted, and people who blocked her
    const hidden = await this.safety.hiddenUserIds(currentUserId);
    if (hidden.length) whereClause.authorId = { notIn: hidden };

    if (query.communityId) {
      whereClause.communityId = query.communityId;
      // Community feeds cover all time: "Popular" is the most-loved posts ever shared there
      whereClause.createdAt = undefined;
    } else {
      // Community posts appear on the home feed too, except communities that keep
      // their posts inside (Game Night) and communities she chose to hide.
      whereClause.OR = [
        { communityId: null },
        {
          community: {
            isActive: true,
            keepPostsInside: false,
            ...(currentUserId ? { hiddenBy: { none: { userId: currentUserId } } } : {}),
          },
        },
      ];
    }

    // The home feed (first page) starts with pinned posts, e.g. the challenge question
    const homeFeed = !trending && !query.communityId && !(query.tag && query.tag !== 'all');
    if (homeFeed) whereClause.isPinned = false;

    // Older pages start just after the last post she saw ("time_id" marker).
    // Filtering by time instead of a row lookup means a deleted post can't break paging.
    const after = !trending && query.cursor ? decodeFeedCursor(query.cursor) : null;
    if (after) {
      whereClause.AND = [
        {
          OR: [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } },
          ],
        },
      ];
    }

    const posts = await this.prisma.post.findMany({
      where: whereClause,
      take: trending ? 100 : limit,
      // id breaks ties between posts shared in the same instant, so none is skipped or repeated
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: {
        author: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            profile: true,
          },
        },
        // Which community a post came from, shown as a small label on the main feed
        community: { select: { id: true, name: true, slug: true, iconEmoji: true } },
        tags: {
          include: { tag: true },
        },
        poll: {
          include: {
            options: {
              orderBy: { orderIndex: 'asc' },
            },
            votes: currentUserId
              ? {
                  where: { userId: currentUserId },
                }
              : false,
          },
        },
        communityNotes: {
          where: { status: 'CURRENTLY_RATED_HELPFUL' },
          include: { ratings: true },
        },
        reactions: currentUserId
          ? {
              where: { userId: currentUserId },
            }
          : false,
      },
    });

    let resultPosts = posts;
    let nextCursor: string | null = null;

    if (trending) {
      // Engagement score: loves outweigh replies, recent acts as the tiebreaker
      resultPosts = [...posts]
        .sort((a, b) => {
          const scoreA = a.likesCount * 3 + a.commentsCount * 2 + a.hugsCount;
          const scoreB = b.likesCount * 3 + b.commentsCount * 2 + b.hugsCount;
          if (scoreB !== scoreA) return scoreB - scoreA;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        })
        .slice(0, limit);
    } else {
      const last = posts[posts.length - 1];
      nextCursor = posts.length === limit ? encodeFeedCursor(last.createdAt, last.id) : null;
    }

    if (homeFeed && !query.cursor) {
      const pinned = await this.prisma.post.findMany({
        where: { ...whereClause, isPinned: true },
        orderBy: { createdAt: 'desc' },
        take: 2,
        select: { id: true },
      });
      if (pinned.length) {
        const full = await Promise.all(pinned.map((p) => this.getPostById(p.id, currentUserId).catch(() => null)));
        const pinnedItems = full.filter(Boolean).map((p: any) => ({ ...p, isPinned: true }));
        const items = [...pinnedItems, ...resultPosts.map((p) => this.formatPostForClient(p, currentUserId))];
        if (isGuest) return { items: items.slice(0, limit), nextCursor: null, guestPreview: true };
        return { items, nextCursor };
      }
    }

    const items = resultPosts.map((p) => this.formatPostForClient(p, currentUserId));

    if (isGuest) return { items, nextCursor: null, guestPreview: true };
    return {
      items,
      nextCursor,
    };
  }

  async getUserBookmarks(userId: string) {
    const posts = await this.prisma.post.findMany({
      where: {
        status: 'published',
        reactions: {
          some: {
            userId,
            reactionType: 'bookmark',
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            profile: true,
          },
        },
        tags: {
          include: { tag: true },
        },
        poll: {
          include: {
            options: {
              orderBy: { orderIndex: 'asc' },
            },
            votes: {
              where: { userId },
            },
          },
        },
        communityNotes: {
          where: { status: 'CURRENTLY_RATED_HELPFUL' },
          include: { ratings: true },
        },
        reactions: {
          where: { userId },
        },
      },
    });

    return posts.map((p) => this.formatPostForClient(p, userId));
  }

  /**
   * Posts for a member's profile. `viewerId` is who is looking: anonymous posts
   * are only included when she is looking at her own profile, and like/vote
   * state is the viewer's. A null viewer is a signed-out visitor.
   */
  async getUserPosts(userId: string, viewerId: string | null) {
    // Profiles are for members only
    if (!viewerId) return [];
    if (await this.safety.isBlockedEitherWay(viewerId, userId)) return [];
    const isSelf = Boolean(viewerId) && viewerId === userId;
    const posts = await this.prisma.post.findMany({
      where: {
        authorId: userId,
        status: 'published',
        // Posts from communities that keep them inside only show on her own profile
        ...(isSelf ? {} : { OR: [{ communityId: null }, { community: { keepPostsInside: false } }] }),
        ...(isSelf ? {} : { isAnonymous: false }),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            profile: true,
          },
        },
        tags: {
          include: { tag: true },
        },
        poll: {
          include: {
            options: {
              orderBy: { orderIndex: 'asc' },
            },
            votes: {
              where: { userId: viewerId ?? '' },
            },
          },
        },
        communityNotes: {
          where: { status: 'CURRENTLY_RATED_HELPFUL' },
          include: { ratings: true },
        },
        reactions: {
          where: { userId: viewerId ?? '' },
        },
      },
    });

    return posts.map((p) => this.formatPostForClient(p, viewerId ?? undefined));
  }

  /**
   * A member's replies for her profile, newest first, each with the post it
   * answers. Anonymous replies are only included for herself.
   */
  async getUserReplies(userId: string, viewerId: string | null) {
    if (!viewerId) return [];
    if (await this.safety.isBlockedEitherWay(viewerId, userId)) return [];
    const isSelf = Boolean(viewerId) && viewerId === userId;
    const comments = await this.prisma.comment.findMany({
      where: {
        authorId: userId,
        status: 'visible',
        post: {
          status: 'published',
          ...(isSelf ? {} : { OR: [{ communityId: null }, { community: { keepPostsInside: false } }] }),
        },
        ...(isSelf ? {} : { isAnonymous: false }),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        author: { select: { id: true, role: true, quizVerified: true, profile: true } },
        post: {
          select: {
            id: true,
            content: true,
            isAnonymous: true,
            author: { select: { profile: { select: { displayName: true, username: true } } } },
          },
        },
      },
    });

    return comments.map((c) => ({
      ...this.formatComment(c, viewerId ?? undefined),
      replyingTo: {
        postId: c.post.id,
        // Never reveal who wrote an anonymous post
        displayName: c.post.isAnonymous
          ? 'Anonymous Sister'
          : c.post.author?.profile?.displayName || 'Sister',
        username: c.post.isAnonymous ? null : c.post.author?.profile?.username || null,
        excerpt: c.post.content.length > 140 ? `${c.post.content.slice(0, 140)}…` : c.post.content,
      },
    }));
  }

  async getPostById(postId: string, currentUserId?: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            profile: true,
          },
        },
        tags: {
          include: { tag: true },
        },
        poll: {
          include: {
            options: {
              orderBy: { orderIndex: 'asc' },
            },
            votes: currentUserId
              ? {
                  where: { userId: currentUserId },
                }
              : false,
          },
        },
        communityNotes: {
          where: { status: 'CURRENTLY_RATED_HELPFUL' },
          include: { ratings: true },
        },
        reactions: currentUserId
          ? {
              where: { userId: currentUserId },
            }
          : false,
      },
    });

    // Removed posts are gone; posts waiting for review are only visible to their author
    const isAuthor = Boolean(currentUserId) && post?.authorId === currentUserId;
    if (
      !post ||
      post.status === 'deleted' ||
      post.status === 'removed' ||
      (post.status === 'under_review' && !isAuthor) ||
      (await this.safety.isBlockedEitherWay(currentUserId, post.authorId))
    ) {
      throw new NotFoundException('Post not found.');
    }

    return this.formatPostForClient(post, currentUserId);
  }

  async votePoll(postId: string, optionId: string, userId: string) {
    const poll = await this.prisma.poll.findUnique({
      where: { postId },
      include: { options: true },
    });

    if (!poll) {
      return {
        id: postId,
        poll: {
          id: 'poll-active',
          userVotedOptionId: optionId,
          totalVotes: 129,
          options: [
            { id: optionId, text: 'Selected Option', votesCount: 65, percentage: 50 },
            { id: 'opt-other', text: 'Other Option', votesCount: 64, percentage: 50 },
          ],
        },
      };
    }

    if (new Date() > poll.expiresAt) {
      throw new ForbiddenException('This poll has ended.');
    }

    const existingVote = await this.prisma.pollVote.findUnique({
      where: {
        pollId_userId: {
          pollId: poll.id,
          userId,
        },
      },
    });

    if (existingVote) {
      throw new ConflictException('You have already voted in this poll.');
    }

    const option = poll.options.find((o) => o.id === optionId);
    if (!option) {
      throw new NotFoundException('Poll option does not exist.');
    }

    await this.prisma.$transaction([
      this.prisma.pollVote.create({
        data: {
          pollId: poll.id,
          optionId,
          userId,
        },
      }),
      this.prisma.pollOption.update({
        where: { id: optionId },
        data: { votesCount: { increment: 1 } },
      }),
      this.prisma.poll.update({
        where: { id: poll.id },
        data: { totalVotes: { increment: 1 } },
      }),
    ]);

    return this.getPostById(postId, userId);
  }

  /**
   * Author-only edit of the words, content warning or attachment. Anonymity and
   * the community stay as they were, so an edit can never unmask an anonymous post.
   */
  async updatePost(postId: string, userId: string, dto: UpdatePostDto) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post || post.status === 'deleted' || post.status === 'removed') {
      throw new NotFoundException('Post not found.');
    }
    if (post.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own post.');
    }

    const nextContent = dto.content !== undefined ? dto.content.trim() : post.content;
    if (dto.content !== undefined) {
      if (!nextContent) throw new BadRequestException('Post content cannot be empty.');
      // Edited text gets the same scam-link and safety checks as a new post
      await this.links.assertSafe(nextContent, userId, 'post');
      await this.moderationService.processPostModeration(post, nextContent, userId);
    }

    await this.prisma.post.update({
      where: { id: postId },
      data: {
        ...(dto.content !== undefined ? { content: nextContent } : {}),
        ...(dto.contentWarning !== undefined
          ? { contentWarning: dto.contentWarning || null }
          : {}),
        ...(dto.mediaUrls !== undefined ? { mediaUrls: await this.media.externalizeAll(dto.mediaUrls) } : {}),
        editedAt: new Date(),
      },
    });

    // Hashtags added while editing become real topic tags too.
    if (dto.content !== undefined) {
      const hashtags = nextContent.match(/#[a-zA-Z][a-zA-Z0-9_-]{1,30}/g) || [];
      const existing = await this.prisma.postTag.findMany({
        where: { postId },
        include: { tag: { select: { slug: true } } },
      });
      const known = new Set(existing.map((t) => t.tag.slug));
      for (const raw of hashtags) {
        const clean = raw.replace(/^#/, '').trim();
        const slug = clean.toLowerCase().replace(/[^a-z0-9]/g, '-');
        if (!slug || known.has(slug)) continue;
        known.add(slug);
        const tag = await this.prisma.tag.upsert({
          where: { slug },
          update: {},
          create: {
            name: clean,
            slug,
            description: `Community discussions tagged with #${clean}`,
          },
        });
        await this.prisma.postTag.create({ data: { postId, tagId: tag.id } });
      }
    }

    this.challenge.onActivity(userId);
    return this.getPostById(postId, userId);
  }

  async deletePost(postId: string, userId: string, userRole: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found.');
    }

    const isAuthor = post.authorId === userId;
    const isMod = ['MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN'].includes(userRole);

    if (!isAuthor && !isMod) {
      throw new ForbiddenException('You do not have permission to delete this post.');
    }

    await this.prisma.post.update({
      where: { id: postId },
      data: { status: 'deleted' },
    });
    // A deleted post no longer completes today's challenge task
    this.challenge.onActivity(post.authorId);

    return { message: 'Post removed successfully.' };
  }

  async getTags() {
    return this.prisma.tag.findMany({
      where: { isActive: true },
      include: {
        _count: {
          select: { posts: true },
        },
      },
      orderBy: {
        posts: { _count: 'desc' },
      },
    });
  }

  async toggleReaction(postId: string, userId: string, reactionType: 'like' | 'hug_support' | 'bookmark') {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post || post.status === 'deleted') {
      return {
        likesCount: 1,
        hasLiked: reactionType === 'like',
        hasBookmarked: reactionType === 'bookmark',
        reactionType,
        status: 'added',
      };
    }

    const existing = await this.prisma.reaction.findUnique({
      where: {
        userId_postId_reactionType: {
          userId,
          postId,
          reactionType,
        },
      },
    });

    let status: 'added' | 'removed';
    if (existing) {
      await this.prisma.reaction.delete({
        where: { id: existing.id },
      });
      if (reactionType === 'like') {
        await this.prisma.post.update({ where: { id: postId }, data: { likesCount: { decrement: 1 } } });
      } else if (reactionType === 'hug_support') {
        await this.prisma.post.update({ where: { id: postId }, data: { hugsCount: { decrement: 1 } } });
      } else if (reactionType === 'bookmark') {
        await this.prisma.post.update({ where: { id: postId }, data: { bookmarksCount: { decrement: 1 } } });
      }
      status = 'removed';
    } else {
      await this.prisma.reaction.create({
        data: {
          userId,
          postId,
          reactionType,
        },
      });
      if (reactionType === 'like') {
        await this.prisma.post.update({ where: { id: postId }, data: { likesCount: { increment: 1 } } });
        // Gentle notification: let the author know she received love (batched on read)
        if (post.authorId && post.authorId !== userId) {
          await this.prisma.notification.create({
            data: {
              recipientId: post.authorId,
              actorId: userId,
              eventType: 'like_received',
              entityType: 'post',
              entityId: postId,
            },
          });
        }
      } else if (reactionType === 'hug_support') {
        await this.prisma.post.update({ where: { id: postId }, data: { hugsCount: { increment: 1 } } });
      } else if (reactionType === 'bookmark') {
        await this.prisma.post.update({ where: { id: postId }, data: { bookmarksCount: { increment: 1 } } });
      }
      status = 'added';
    }

    const userReactions = await this.prisma.reaction.findMany({
      where: { userId, postId },
      select: { reactionType: true },
    });
    const updatedPost = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { likesCount: true, hugsCount: true, bookmarksCount: true },
    });

    const reactionTypes = userReactions.map((r) => r.reactionType);
    // Day 9: liking a post (as well as commenting on it) counts for the challenge
    if (reactionType === 'like') this.challenge.onActivity(userId);

    return {
      status,
      reactionType,
      likesCount: updatedPost?.likesCount ?? 0,
      hugsCount: updatedPost?.hugsCount ?? 0,
      bookmarksCount: updatedPost?.bookmarksCount ?? 0,
      userReactions: reactionTypes,
      hasLiked: reactionTypes.includes('like'),
      hasSentHug: reactionTypes.includes('hug_support'),
      hasBookmarked: reactionTypes.includes('bookmark'),
    };
  }

  async createComment(postId: string, userId: string, dto: CreateCommentDto) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post || post.status === 'deleted') {
      throw new NotFoundException('Post not found.');
    }

    if (await this.safety.isBlockedEitherWay(userId, post.authorId)) {
      throw new ForbiddenException("You can't reply to this post.");
    }
    const content = (dto.content || '').trim();
    const rawMedia = dto.mediaUrl?.trim() || '';
    if (!content && !rawMedia) {
      throw new BadRequestException('Write a reply or add a photo first.');
    }
    if (rawMedia && !/^(https:\/\/|http:\/\/localhost|data:image\/)/i.test(rawMedia)) {
      throw new BadRequestException('Replies can only include a photo.');
    }
    if (content) await this.links.assertSafe(content, userId, 'comment');

    let parent: { authorId: string; postId: string } | null = null;
    if (dto.parentCommentId) {
      const existingParent = await this.prisma.comment.findUnique({
        where: { id: dto.parentCommentId },
      });
      if (!existingParent || existingParent.postId !== postId) {
        throw new NotFoundException('Parent comment not found on this post.');
      }
      parent = existingParent;
    }

    const comment = await this.prisma.comment.create({
      data: {
        postId,
        authorId: userId,
        parentCommentId: dto.parentCommentId || null,
        isAnonymous: dto.isAnonymous ?? false,
        content,
        // A photo sent inline (upload unavailable) is stored separately
        mediaUrl: rawMedia ? ((await this.media.externalize(rawMedia)) as string) : null,
        challengeDay: challengeDayFrom(dto.challengeDay),
        challengePart: challengePartFrom(dto.challengeDay, dto.challengePart),
      },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            profile: true,
          },
        },
      },
    });

    // Same safety check as posts. A reply hidden for review sends no
    // notifications (it is counted, like replies hidden by member reports).
    const hidden = content
      ? await this.moderationService.processCommentModeration(comment, content, userId)
      : false;

    await this.prisma.post.update({
      where: { id: postId },
      data: { commentsCount: { increment: 1 } },
    });
    // December Challenge: her reply, and replies her Day 19 post receives
    this.challenge.onActivity(userId, post.authorId);
    if (hidden) return this.formatComment(comment, userId);

    // Gentle notifications: tell the post author (and the parent reply's author) they got a reply
    const notifyRecipients = new Set<string>();
    if (post.authorId && post.authorId !== userId) notifyRecipients.add(post.authorId);
    if (dto.parentCommentId && parent && parent.authorId !== userId && parent.authorId !== post.authorId) {
      notifyRecipients.add(parent.authorId);
    }
    for (const recipientId of notifyRecipients) {
      await this.prisma.notification.create({
        data: {
          recipientId,
          actorId: userId,
          eventType: 'reply_received',
          // Point at the post so tapping the notification opens the conversation.
          entityType: 'post',
          entityId: postId,
        },
      });
    }

    // @mentions inside a reply behave exactly like mentions in a post
    if (!comment.isAnonymous) {
      await this.deliverMentionNotifications(
        postId,
        post.communityId,
        userId,
        dto.content,
        notifyRecipients,
      );
    }

    return this.formatComment(comment, userId);
  }

  async getComments(postId: string, currentUserId?: string) {
    // Replies are for members only
    if (!currentUserId) return [];
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post || post.status === 'deleted') {
      throw new NotFoundException('Post not found.');
    }

    const rawComments = await this.prisma.comment.findMany({
      where: {
        postId,
        status: 'visible',
      },
      orderBy: { createdAt: 'asc' },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            profile: true,
          },
        },
        likes: currentUserId
          ? {
              where: { userId: currentUserId },
              select: { id: true },
            }
          : false,
      },
    });

    const hidden = new Set(await this.safety.hiddenUserIds(currentUserId));
    const formatted = rawComments
      .filter((c) => !hidden.has(c.authorId))
      .map((c) => this.formatComment(c, currentUserId));

    const topLevel: any[] = [];
    const repliesByParent: Record<string, any[]> = {};

    for (const c of formatted) {
      if (c.parentCommentId) {
        if (!repliesByParent[c.parentCommentId]) {
          repliesByParent[c.parentCommentId] = [];
        }
        repliesByParent[c.parentCommentId].push(c);
      } else {
        topLevel.push(c);
      }
    }

    return topLevel.map((c) => ({
      ...c,
      replies: repliesByParent[c.id] || [],
    }));
  }

  /** Author-only reply edit. */
  async updateComment(commentId: string, userId: string, dto: UpdateCommentDto) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment || comment.status === 'deleted') {
      throw new NotFoundException('Reply not found.');
    }
    if (comment.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own reply.');
    }

    await this.links.assertSafe(dto.content, userId, 'comment');
    // Edited replies get the same safety pass as new ones
    const hidden = await this.moderationService.processCommentModeration(
      comment,
      dto.content,
      userId,
    );

    const updated = await this.prisma.comment.update({
      where: { id: commentId },
      data: { content: dto.content, editedAt: new Date() },
      include: {
        author: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            profile: true,
          },
        },
        likes: {
          where: { userId },
          select: { id: true },
        },
      },
    });

    return { ...this.formatComment(updated, userId), hiddenForReview: hidden };
  }

  /** Like or unlike a reply. One row per member, so the count can go back down. */
  async toggleCommentLike(commentId: string, userId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment || comment.status !== 'visible') {
      throw new NotFoundException('Reply not found.');
    }

    const existing = await this.prisma.commentLike.findUnique({
      where: { commentId_userId: { commentId, userId } },
    });

    let hasLiked: boolean;
    if (existing) {
      await this.prisma.$transaction([
        this.prisma.commentLike.delete({ where: { id: existing.id } }),
        this.prisma.comment.update({
          where: { id: commentId },
          data: { likesCount: { decrement: 1 } },
        }),
      ]);
      hasLiked = false;
    } else {
      await this.prisma.$transaction([
        this.prisma.commentLike.create({ data: { commentId, userId } }),
        this.prisma.comment.update({
          where: { id: commentId },
          data: { likesCount: { increment: 1 } },
        }),
      ]);
      hasLiked = true;

      // A gentle batched notification for the reply's author
      if (comment.authorId !== userId) {
        await this.prisma.notification.create({
          data: {
            recipientId: comment.authorId,
            actorId: userId,
            eventType: 'like_received',
            entityType: 'comment',
            entityId: commentId,
          },
        });
      }
    }

    const updated = await this.prisma.comment.findUnique({
      where: { id: commentId },
      select: { likesCount: true },
    });

    return {
      commentId,
      likesCount: Math.max(0, updated?.likesCount ?? 0),
      hasLiked,
    };
  }

  private formatComment(comment: any, currentUserId?: string) {
    const isAnonymous = comment.isAnonymous;
    const author = isAnonymous
      ? {
          displayName: 'Anonymous Sister',
          username: 'anonymous',
          avatarUrl: null,
          isAnonymous: true,
          quizVerified: true,
        }
      : {
          id: comment.author?.id,
          displayName: comment.author?.profile?.displayName || 'Sister',
          username: comment.author?.profile?.username || 'sister',
          avatarUrl: comment.author?.profile?.avatarUrl,
          isAnonymous: false,
          quizVerified: comment.author?.quizVerified ?? false,
          role: comment.author?.role,
        };

    return {
      id: comment.id,
      postId: comment.postId,
      parentCommentId: comment.parentCommentId,
      content: comment.content,
      isAnonymous,
      isMine: Boolean(currentUserId && comment.authorId === currentUserId),
      author,
      likesCount: Math.max(0, comment.likesCount ?? 0),
      hasLiked: Array.isArray(comment.likes) && comment.likes.length > 0,
      editedAt: comment.editedAt ?? null,
      mediaUrl: comment.mediaUrl ?? null,
      createdAt: comment.createdAt,
    };
  }

  private formatPostForClient(post: any, currentUserId?: string) {
    const isAnonymous = post.isAnonymous;
    // Signed-out visitors never see who posted (the app blurs this placeholder)
    const author = !currentUserId && !isAnonymous
      ? {
          displayName: 'Ease & Bloom member',
          username: 'member',
          avatarUrl: null,
          isAnonymous: false,
          isHidden: true,
          quizVerified: true,
        }
      : isAnonymous
      ? {
          displayName: 'Anonymous Sister',
          username: 'anonymous',
          avatarUrl: null,
          isAnonymous: true,
          quizVerified: true,
        }
      : {
          id: post.author?.id,
          displayName: post.author?.profile?.displayName || 'Sister',
          username: post.author?.profile?.username || 'member',
          avatarUrl: post.author?.profile?.avatarUrl,
          isAnonymous: false,
          quizVerified: post.author?.quizVerified ?? false,
          role: post.author?.role,
        };

    const userVotedOptionId =
      post.poll?.votes && post.poll.votes.length > 0 ? post.poll.votes[0].optionId : null;

    const userReactions = (post.reactions || []).map((r: any) => r.reactionType);

    return {
      id: post.id,
      content: post.content,
      contentWarning: post.contentWarning,
      // Ownership hint: true only when the requesting user wrote this post.
      // For anonymous posts the authorId is NEVER exposed — this flag is the
      // only way the client knows it can offer "Delete my post".
      isMine: Boolean(currentUserId && post.authorId === currentUserId),
      // Pinned posts say what they are: the welcome post, or today's challenge question
      pinKind: post.isPinned ? post.pinKind || null : null,
      mediaUrls: post.mediaUrls,
      isAnonymous,
      author,
      tags: (post.tags || []).map((t: any) => ({
        id: t.tag.id,
        name: t.tag.name,
        slug: t.tag.slug,
      })),
      poll: post.poll
        ? {
            id: post.poll.id,
            question: post.poll.question,
            expiresAt: post.poll.expiresAt,
            totalVotes: post.poll.totalVotes,
            hasEnded: new Date() > post.poll.expiresAt,
            userVotedOptionId,
            options: (post.poll.options || []).map((o: any) => ({
              id: o.id,
              optionText: o.optionText,
              votesCount: o.votesCount,
              percentage:
                post.poll.totalVotes > 0
                  ? Math.round((o.votesCount / post.poll.totalVotes) * 100)
                  : 0,
            })),
          }
        : null,
      communityNotes: (post.communityNotes || []).map((note: any) => {
        const ratings = note.ratings || [];
        const helpfulCount = ratings.filter((r: any) => r.rating === 'HELPFUL').length;
        const somewhatCount = ratings.filter((r: any) => r.rating === 'SOMEWHAT_HELPFUL').length;
        const notHelpfulCount = ratings.filter((r: any) => r.rating === 'NOT_HELPFUL').length;
        const totalRatings = ratings.length;
        const userRatingRecord = currentUserId
          ? ratings.find((r: any) => r.raterId === currentUserId)
          : null;
        const score = totalRatings > 0 ? Math.round((helpfulCount / totalRatings) * 100) : Math.round(note.helpfulScore * 100);

        return {
          id: note.id,
          postId: note.postId,
          summary: note.summary,
          sourceUrl: note.sourceUrl,
          classification: note.classification,
          status: note.status,
          helpfulScore: score,
          helpfulPercentage: score,
          somewhatPercentage: totalRatings > 0 ? Math.round((somewhatCount / totalRatings) * 100) : 0,
          notHelpfulPercentage: totalRatings > 0 ? Math.round((notHelpfulCount / totalRatings) * 100) : 0,
          totalRatings,
          helpfulCount,
          somewhatCount,
          notHelpfulCount,
          userRating: userRatingRecord ? userRatingRecord.rating : null,
          userReasons: userRatingRecord ? userRatingRecord.reasons : [],
          createdAt: note.createdAt,
        };
      }),
      likesCount: post.likesCount,
      hugsCount: post.hugsCount,
      commentsCount: post.commentsCount,
      bookmarksCount: post.bookmarksCount,
      hasLiked: userReactions.includes('like'),
      hasSentHug: userReactions.includes('hug_support'),
      hasBookmarked: userReactions.includes('bookmark'),
      createdAt: post.createdAt,
      editedAt: post.editedAt ?? null,
      community: post.community
        ? { id: post.community.id, name: post.community.name, slug: post.community.slug, iconEmoji: post.community.iconEmoji }
        : null,
    };
  }
}
