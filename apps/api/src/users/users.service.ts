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

    const [postsCount, likesGiven, likesReceived] = await Promise.all([
      this.prisma.post.count({ where: { authorId: userId, status: 'published' } }),
      this.prisma.reaction.count({ where: { userId, reactionType: 'like' } }),
      this.prisma.reaction.count({
        where: { reactionType: 'like', post: { authorId: userId } },
      }),
    ]);

    return {
      ...profile,
      stats: {
        posts: postsCount,
        likesGiven,
        likesReceived,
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
    } else {
      await this.prisma.follow.create({
        data: {
          followerId,
          followingId: targetUserId,
        },
      });
      isFollowing = true;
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
