import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SafetyService } from '../safety/safety.service';
import { LinkSafetyService } from '../safety/link-safety.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { MediaService } from '../media/media.service';
import { ChallengeService } from '../challenge/challenge.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly safety: SafetyService,
    private readonly links: LinkSafetyService,
    private readonly media: MediaService,
    private readonly challenge: ChallengeService,
  ) {}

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
            emailCommunityActivity: true,
            emailWeeklyDigest: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found.');
    }

    const [postsCount, likesGiven, likesReceived, followingCount] =
      await Promise.all([
        this.prisma.post.count({ where: { authorId: userId, status: 'published' } }),
        this.prisma.reaction.count({ where: { userId, reactionType: 'like' } }),
        this.prisma.reaction.count({
          where: { reactionType: 'like', post: { authorId: userId } },
        }),
        // Only shown to her on her own profile (follower counts are not shown anywhere)
        // Everyone she has followed, including requests still waiting to be accepted
        this.prisma.follow.count({ where: { followerId: userId } }),
      ]);

    return {
      ...profile,
      stats: {
        posts: postsCount,
        likesGiven,
        likesReceived,
        following: followingCount,
      },
    };
  }

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    await this.links.assertSafe((dto as any).bio, userId, 'bio');
    // Email choices live on the account, not the profile.
    const { emailCommunityActivity, emailWeeklyDigest, ...profileChanges } = dto;
    const updated = await this.prisma.profile.update({
      where: { userId },
      data: {
        ...profileChanges,
        // An inline photo is stored separately so lists that show avatars stay small
        ...(profileChanges.avatarUrl !== undefined
          ? { avatarUrl: (await this.media.externalize(profileChanges.avatarUrl)) || null }
          : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            quizVerified: true,
            emailCommunityActivity: true,
            emailWeeklyDigest: true,
          },
        },
      },
    });

    // December Challenge Day 1: profile photo and bio
    this.challenge.onActivity(userId);

    if (emailCommunityActivity !== undefined || emailWeeklyDigest !== undefined) {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(emailCommunityActivity !== undefined ? { emailCommunityActivity } : {}),
          ...(emailWeeklyDigest !== undefined ? { emailWeeklyDigest } : {}),
        },
        select: {
          id: true,
          email: true,
          role: true,
          quizVerified: true,
          emailCommunityActivity: true,
          emailWeeklyDigest: true,
        },
      });
      return { ...updated, user };
    }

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
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException(`Member @${username} not found.`);
    }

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
    };
  }

  /**
   * Where two sisters stand with each other, from my side:
   *  - following: she accepted my follow
   *  - requested: I asked and she hasn't accepted (a "Not now" also stays "requested" to me,
   *    so I'm never told she said no)
   *  - incoming: she asked to follow me and I haven't answered yet
   *  - connected: we follow each other, so we can message
   */
  private async relationship(meId: string, otherId: string) {
    const [mine, hers] = await Promise.all([
      this.prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: meId, followingId: otherId } },
      }),
      this.prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: otherId, followingId: meId } },
      }),
    ]);
    const isFollowing = mine?.status === 'accepted';
    const isFollowedBy = hers?.status === 'accepted';
    return {
      isFollowing,
      isFollowedBy,
      isRequested: mine?.status === 'pending' || mine?.status === 'declined',
      hasRequestedYou: hers?.status === 'pending',
      isMutual: isFollowing && isFollowedBy,
    };
  }

  /**
   * One button, three jobs:
   *  - not following: send a follow request (or follow straight back if she already follows me)
   *  - requested: cancel the request
   *  - following: unfollow
   */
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

    const key = { followerId_followingId: { followerId, followingId: targetUserId } };
    const existing = await this.prisma.follow.findUnique({ where: key });
    if (!existing && (await this.safety.isBlockedEitherWay(followerId, targetUserId))) {
      throw new ForbiddenException("You can't follow this account.");
    }

    if (existing) {
      // Unfollow, or take back a request
      await this.prisma.follow.delete({ where: key });
      await this.prisma.notification.deleteMany({
        where: {
          recipientId: targetUserId,
          actorId: followerId,
          eventType: { in: ['follow_request', 'follow_received'] },
          isRead: false,
        },
      });
    } else {
      // If she already follows me, she's said yes to me before: follow straight back
      const hers = await this.prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: targetUserId, followingId: followerId } },
      });
      const instant = hers?.status === 'accepted';
      await this.prisma.follow.create({
        data: { followerId, followingId: targetUserId, status: instant ? 'accepted' : 'pending' },
      });
      await this.prisma.notification.deleteMany({
        where: {
          recipientId: targetUserId,
          actorId: followerId,
          eventType: { in: ['follow_request', 'follow_received'] },
        },
      });
      await this.prisma.notification.create({
        data: {
          recipientId: targetUserId,
          actorId: followerId,
          eventType: instant ? 'follow_received' : 'follow_request',
          entityType: 'user',
          entityId: followerId,
        },
      });
    }

    const rel = await this.relationship(followerId, targetUserId);
    return {
      ...rel,
      targetUserId,
      targetUsername: targetUser.profile?.username,
      targetDisplayName: targetUser.profile?.displayName,
    };
  }

  /** Sisters waiting for me to answer their follow request, newest first. */
  async getFollowRequests(userId: string) {
    const rows = await this.prisma.follow.findMany({
      where: { followingId: userId, status: 'pending', follower: { isSuspended: false } },
      orderBy: { createdAt: 'desc' },
      include: { follower: { include: { profile: true } } },
    });
    return rows.map((r) => ({
      userId: r.followerId,
      username: r.follower.profile?.username || 'sister',
      displayName: r.follower.profile?.displayName || 'Sister',
      avatarUrl: r.follower.profile?.avatarUrl || null,
      bio: r.follower.profile?.bio || '',
      requestedAt: r.createdAt,
    }));
  }

  /**
   * Accept: we're connected. She follows me, I follow her back, and we can message.
   */
  async acceptFollowRequest(userId: string, requesterId: string) {
    const key = { followerId_followingId: { followerId: requesterId, followingId: userId } };
    const request = await this.prisma.follow.findUnique({ where: key });
    if (!request) {
      throw new NotFoundException('This request is no longer waiting.');
    }
    if (await this.safety.isBlockedEitherWay(userId, requesterId)) {
      throw new ForbiddenException("You can't accept this request.");
    }

    if (request.status !== 'accepted') {
      await this.prisma.follow.update({ where: key, data: { status: 'accepted' } });
    }
    await this.prisma.follow.upsert({
      where: { followerId_followingId: { followerId: userId, followingId: requesterId } },
      update: { status: 'accepted' },
      create: { followerId: userId, followingId: requesterId, status: 'accepted' },
    });

    // Any old chat between them opens up
    await this.prisma.conversation.updateMany({
      where: {
        status: 'pending',
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: requesterId } } },
        ],
      },
      data: { status: 'accepted' },
    });

    // Her request is answered; tell her she can message now
    await this.prisma.notification.deleteMany({
      where: {
        recipientId: userId,
        actorId: requesterId,
        eventType: { in: ['follow_request', 'connect_request'] },
      },
    });
    if (request.status !== 'accepted') {
      await this.prisma.notification.create({
        data: {
          recipientId: requesterId,
          actorId: userId,
          eventType: 'follow_accepted',
          entityType: 'user',
          entityId: userId,
        },
      });
    }

    return { message: "You're connected. You can message each other now", ...(await this.relationship(userId, requesterId)) };
  }

  /** Not now: the request quietly closes. She isn't told. */
  async declineFollowRequest(userId: string, requesterId: string) {
    const key = { followerId_followingId: { followerId: requesterId, followingId: userId } };
    const request = await this.prisma.follow.findUnique({ where: key });
    if (request?.status === 'pending') {
      await this.prisma.follow.update({ where: key, data: { status: 'declined' } });
    }
    await this.prisma.conversation.updateMany({
      where: {
        status: 'pending',
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: requesterId } } },
        ],
      },
      data: { status: 'declined', declinedAt: new Date() },
    });
    await this.prisma.notification.deleteMany({
      where: {
        recipientId: userId,
        actorId: requesterId,
        eventType: { in: ['follow_request', 'connect_request'] },
      },
    });
    return { message: 'Got it.' };
  }

  async getFollowStatus(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      return {
        isFollowing: false,
        isFollowedBy: false,
        isRequested: false,
        hasRequestedYou: false,
        isMutual: false,
        isSelf: true,
      };
    }
    return { ...(await this.relationship(currentUserId, targetUserId)), isSelf: false };
  }

  async getMutuals(userId: string) {
    const following = await this.prisma.follow.findMany({
      where: { followerId: userId, status: 'accepted' },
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
        status: 'accepted',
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
   * Sisters to follow, best matches first:
   * 1. sisters who follow her,
   * 2. sisters followed by people she follows,
   * 3. other recently joined sisters.
   * Without a search, sisters she already follows or has asked to follow are left out.
   * With `q`, everyone matching the name/username is returned with where they stand.
   * Skips suspended accounts.
   */
  async getConnectionSuggestions(userId: string, limit = 6, q?: string) {
    const take = Math.min(Math.max(limit, 1), 20);
    const search = q?.trim().replace(/^@/, '');

    const blockedIds = await this.safety.blockedUserIds(userId);
    const [mine, toMe, openChats] = await Promise.all([
      this.prisma.follow.findMany({ where: { followerId: userId }, select: { followingId: true, status: true } }),
      this.prisma.follow.findMany({ where: { followingId: userId }, select: { followerId: true, status: true } }),
      this.prisma.conversationParticipant.findMany({
        where: { userId: { not: userId }, conversation: { status: 'accepted', participants: { some: { userId } } } },
        select: { userId: true },
      }),
    ]);
    // Sisters she already has a chat open with can always be messaged
    const chattingWith = new Set(openChats.map((c) => c.userId));
    const myStatus = new Map(mine.map((f) => [f.followingId, f.status]));
    const herStatus = new Map(toMe.map((f) => [f.followerId, f.status]));
    const followingIds = mine.filter((f) => f.status === 'accepted').map((f) => f.followingId);

    // Friends-of-friends: who do the sisters I follow follow?
    const secondDegree = followingIds.length
      ? await this.prisma.follow.findMany({
          where: { followerId: { in: followingIds }, followingId: { not: userId }, status: 'accepted' },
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
        id: { notIn: [userId, ...blockedIds] },
        isSuspended: false,
        profile: {
          is: search
            ? {
                OR: [
                  { displayName: { contains: search, mode: 'insensitive' } },
                  { username: { contains: search, mode: 'insensitive' } },
                ],
              }
            : {},
        },
      },
      include: { profile: true },
      orderBy: { createdAt: 'desc' },
      // A name search only needs matching rows; plain suggestions scan wider
      take: search ? 50 : 200,
    });

    const connectionFor = (otherId: string) => {
      const m = myStatus.get(otherId);
      const h = herStatus.get(otherId);
      if (m === 'accepted' && h === 'accepted') return 'connected' as const;
      if (h === 'pending') return 'incoming' as const;
      if (m === 'pending' || m === 'declined') return 'requested' as const;
      if (m === 'accepted') return 'following' as const;
      return 'none' as const;
    };

    const scored = candidates
      // Plain suggestions only list sisters she hasn't followed or asked yet
      .filter((u) => (search ? true : !myStatus.has(u.id) && herStatus.get(u.id) !== 'pending'))
      .map((u) => {
        const shared = sharedCount.get(u.id) || 0;
        const followsYou = herStatus.get(u.id) === 'accepted';
        const connection = connectionFor(u.id);
        const isNew = Date.now() - u.createdAt.getTime() < 30 * 24 * 60 * 60 * 1000;
        let reason = isNew ? 'New to Ease & Bloom' : 'Suggested for you';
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
          /** none / requested / incoming (she asked you) / following (one way) / connected (can message) */
          connection,
          /** True when you can message her right now */
          canMessageNow:
            chattingWith.has(u.id) ||
            (u.profile?.dmPrivacy !== 'CLOSED' &&
              (connection === 'connected' || u.profile?.dmPrivacy === 'EVERYONE')),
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
