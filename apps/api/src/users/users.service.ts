import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            quizVerified: true,
            quizCompletedAt: true,
            createdAt: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found.');
    }

    const [postsCount, likesGiven, likesReceived, followersCount, followingCount] =
      await Promise.all([
        this.prisma.post.count({ where: { authorId: userId, status: 'published' } }),
        this.prisma.reaction.count({ where: { userId, reactionType: 'like' } }),
        this.prisma.reaction.count({
          where: { reactionType: 'like', post: { authorId: userId } },
        }),
        this.prisma.follow.count({ where: { followingId: userId } }),
        this.prisma.follow.count({ where: { followerId: userId } }),
      ]);

    return {
      ...profile,
      stats: {
        posts: postsCount,
        likesGiven,
        likesReceived,
        followers: followersCount,
        following: followingCount,
      },
    };
  }

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    const updated = await this.prisma.profile.update({
      where: { userId },
      data: {
        ...dto,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            quizVerified: true,
          },
        },
      },
    });

    return updated;
  }

  async getPublicProfile(username: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { username: username.toLowerCase() },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            quizVerified: true,
            createdAt: true,
            _count: {
              select: {
                posts: true,
                followers: true,
                following: true,
              },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException(`Member @${username} not found.`);
    }

    const likesReceived = await this.prisma.reaction.count({
      where: { reactionType: 'like', post: { authorId: profile.user.id } },
    });

    return {
      userId: profile.userId,
      username: profile.username,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      reputationScore: profile.reputationScore,
      role: profile.user.role,
      quizVerified: profile.user.quizVerified,
      joinedAt: profile.user.createdAt,
      stats: {
        ...profile.user._count,
        likesReceived,
      },
    };
  }

  async getFollowers(targetUserId: string, currentUserId?: string) {
    const targetUser = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!targetUser) {
      throw new NotFoundException('Sister not found.');
    }

    const follows = await this.prisma.follow.findMany({
      where: { followingId: targetUserId },
      orderBy: { createdAt: 'desc' },
      include: { follower: { include: { profile: true } } },
      take: 100,
    });

    return Promise.all(follows.map((f) => this.formatFollowCard(f.follower, currentUserId)));
  }

  async getFollowing(targetUserId: string, currentUserId?: string) {
    const targetUser = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!targetUser) {
      throw new NotFoundException('Sister not found.');
    }

    const follows = await this.prisma.follow.findMany({
      where: { followerId: targetUserId },
      orderBy: { createdAt: 'desc' },
      include: { following: { include: { profile: true } } },
      take: 100,
    });

    return Promise.all(follows.map((f) => this.formatFollowCard(f.following, currentUserId)));
  }

  private async formatFollowCard(user: any, currentUserId?: string) {
    return {
      userId: user.id,
      username: user.profile?.username || 'sister',
      displayName: user.profile?.displayName || 'Sister',
      bio: user.profile?.bio || '',
      avatarUrl: user.profile?.avatarUrl || null,
      isMe: user.id === currentUserId,
    };
  }

  async toggleFollow(followerId: string, targetUserId: string) {
    if (followerId === targetUserId) {
      throw new ConflictException('You cannot follow yourself.');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: { profile: true },
    });

    if (!targetUser) {
      throw new NotFoundException('Sister not found.');
    }

    const existingFollow = await this.prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId: targetUserId,
        },
      },
    });

    let isFollowing: boolean;
    if (existingFollow) {
      await this.prisma.follow.delete({
        where: {
          followerId_followingId: {
            followerId,
            followingId: targetUserId,
          },
        },
      });
      isFollowing = false;
      // Drop the "followed you" ping if she hasn't seen it yet
      await this.prisma.notification.deleteMany({
        where: {
          recipientId: targetUserId,
          actorId: followerId,
          eventType: 'follow_received',
          isRead: false,
        },
      });
    } else {
      await this.prisma.follow.create({
        data: {
          followerId,
          followingId: targetUserId,
        },
      });
      isFollowing = true;
      // One "followed you" notification per follower, even after re-follows
      await this.prisma.notification.deleteMany({
        where: { recipientId: targetUserId, actorId: followerId, eventType: 'follow_received' },
      });
      await this.prisma.notification.create({
        data: {
          recipientId: targetUserId,
          actorId: followerId,
          eventType: 'follow_received',
          entityType: 'user',
          entityId: followerId,
        },
      });
    }

    const isFollowedBy = await this.prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: targetUserId,
          followingId: followerId,
        },
      },
    });

    return {
      isFollowing,
      isFollowedBy: !!isFollowedBy,
      isMutual: isFollowing && !!isFollowedBy,
      targetUserId,
      targetUsername: targetUser.profile?.username,
      targetDisplayName: targetUser.profile?.displayName,
    };
  }

  async getFollowStatus(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      return {
        isFollowing: false,
        isFollowedBy: false,
        isMutual: false,
        isSelf: true,
      };
    }

    const [followRecord, followedByRecord] = await Promise.all([
      this.prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: currentUserId,
            followingId: targetUserId,
          },
        },
      }),
      this.prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: targetUserId,
            followingId: currentUserId,
          },
        },
      }),
    ]);

    const isFollowing = !!followRecord;
    const isFollowedBy = !!followedByRecord;

    return {
      isFollowing,
      isFollowedBy,
      isMutual: isFollowing && isFollowedBy,
      isSelf: false,
    };
  }

  async getMutuals(userId: string) {
    const following = await this.prisma.follow.findMany({
      where: { followerId: userId },
      select: { followingId: true },
    });

    const followingIds = following.map((f) => f.followingId);

    if (followingIds.length === 0) {
      return [];
    }

    const mutualFollows = await this.prisma.follow.findMany({
      where: {
        followerId: { in: followingIds },
        followingId: userId,
      },
      include: {
        follower: {
          include: {
            profile: true,
          },
        },
      },
    });

    return mutualFollows.map((mf) => ({
      userId: mf.follower.id,
      username: mf.follower.profile?.username || 'sister',
      displayName: mf.follower.profile?.displayName || 'Sister',
      avatarUrl: mf.follower.profile?.avatarUrl,
      bio: mf.follower.profile?.bio,
      dmPrivacy: mf.follower.profile?.dmPrivacy,
    }));
  }

  /**
   * Sisters to connect with, best matches first:
   * 1. sisters who follow her,
   * 2. sisters followed by people she follows,
   * 3. other recently joined sisters.
   * Without a search, sisters she already has a conversation (or request) with are left out.
   * With `q`, everyone matching the name/username is returned with her connection status.
   * Skips suspended accounts and closed inboxes.
   */
  async getConnectionSuggestions(userId: string, limit = 6, q?: string) {
    const take = Math.min(Math.max(limit, 1), 20);
    const search = q?.trim().replace(/^@/, '');

    const [following, followers, conversations] = await Promise.all([
      this.prisma.follow.findMany({ where: { followerId: userId }, select: { followingId: true } }),
      this.prisma.follow.findMany({ where: { followingId: userId }, select: { followerId: true } }),
      this.prisma.conversation.findMany({
        where: { participants: { some: { userId } } },
        select: { id: true, status: true, requestedById: true, participants: { select: { userId: true } } },
      }),
    ]);
    const followingIds = new Set(following.map((f) => f.followingId));
    const followsMe = new Set(followers.map((f) => f.followerId));

    // Connection status with each sister I already have a conversation with
    const connectionWith = new Map<string, { status: 'connected' | 'requested' | 'incoming' | 'declined'; conversationId: string }>();
    for (const c of conversations) {
      const other = c.participants.find((p) => p.userId !== userId)?.userId;
      if (!other) continue;
      let status: 'connected' | 'requested' | 'incoming' | 'declined' = 'connected';
      if (c.status === 'declined') status = 'declined';
      else if (c.status === 'pending') status = c.requestedById === userId ? 'requested' : 'incoming';
      connectionWith.set(other, { status, conversationId: c.id });
    }

    // Friends-of-friends: who do the sisters I follow follow?
    const secondDegree = followingIds.size
      ? await this.prisma.follow.findMany({
          where: { followerId: { in: [...followingIds] }, followingId: { not: userId } },
          select: { followingId: true, follower: { select: { profile: { select: { displayName: true } } } } },
        })
      : [];
    const sharedCount = new Map<string, number>();
    const sharedName = new Map<string, string>();
    for (const f of secondDegree) {
      sharedCount.set(f.followingId, (sharedCount.get(f.followingId) || 0) + 1);
      if (!sharedName.has(f.followingId) && f.follower.profile?.displayName) {
        sharedName.set(f.followingId, f.follower.profile.displayName);
      }
    }

    const candidates = await this.prisma.user.findMany({
      where: {
        id: { not: userId },
        isSuspended: false,
        profile: {
          is: {
            dmPrivacy: { not: 'CLOSED' },
            ...(search
              ? {
                  OR: [
                    { displayName: { contains: search, mode: 'insensitive' } },
                    { username: { contains: search, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
        },
      },
      include: { profile: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const scored = candidates
      .filter((u) => {
        const conn = connectionWith.get(u.id);
        if (conn?.status === 'declined') return false;
        // Plain suggestions only list sisters she isn't talking to yet
        return search ? true : !conn;
      })
      .map((u) => {
        const shared = sharedCount.get(u.id) || 0;
        const followsYou = followsMe.has(u.id);
        const isMutual = followsYou && followingIds.has(u.id);
        const conn = connectionWith.get(u.id);
        const isNew = Date.now() - u.createdAt.getTime() < 30 * 24 * 60 * 60 * 1000;
        let reason = isNew ? 'New to the sanctuary' : 'Suggested for you';
        if (followsYou) reason = 'Follows you';
        else if (shared > 1) reason = `Followed by ${sharedName.get(u.id)} and ${shared - 1} other${shared > 2 ? 's' : ''}`;
        else if (shared === 1) reason = `Followed by ${sharedName.get(u.id)}`;
        return {
          userId: u.id,
          username: u.profile?.username || 'sister',
          displayName: u.profile?.displayName || 'Sister',
          avatarUrl: u.profile?.avatarUrl || null,
          bio: u.profile?.bio || '',
          followsYou,
          reason,
          /** none = can send a connect request; requested = waiting on her; incoming = she asked you; connected = chat is open */
          connection: (conn?.status || 'none') as 'none' | 'requested' | 'incoming' | 'connected',
          conversationId: conn?.conversationId || null,
          /** True when a new conversation would open straight away (no request needed) */
          canMessageNow: !conn && (isMutual || u.profile?.dmPrivacy === 'EVERYONE'),
          score: (followsYou ? 1000 : 0) + shared * 10,
        };
      });

    // Stable sort keeps "newest first" among equal scores
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, take)
      .map(({ score, ...rest }) => rest);
  }

  async checkUsernameAvailable(username: string) {
    const cleanUsername = username.toLowerCase().trim();
    const existing = await this.prisma.profile.findUnique({
      where: { username: cleanUsername },
    });
    return {
      username: cleanUsername,
      isAvailable: !existing,
    };
  }
}
