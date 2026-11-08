import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommunityDto } from './dto/create-community.dto';

@Injectable()
export class CommunitiesService {
  constructor(private readonly prisma: PrismaService) {}

  private slugify(name: string) {
    return (
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'community'
    );
  }

  /** Pick a lead emoji matching the community name; clients can override. */
  private guessEmoji(name: string, provided?: string) {
    if (provided) return provided;
    const map: Array<[RegExp, string]> = [
      [/tech|stem|code|sci/i, '🔬'],
      [/mom|mother|preg/i, '🤱'],
      [/mind|mental|anx|heal/i, '🧠'],
      [/fit|body|health/i, '💪'],
      [/money|career|work/i, '💼'],
      [/pray|faith|spirit/i, '🕊️'],
      [/art|creat|writ/i, '🎨'],
      [/book|read/i, '📚'],
    ];
    for (const [re, emoji] of map) {
      if (re.test(name)) return emoji;
    }
    return '🌸';
  }

  async create(userId: string, dto: CreateCommunityDto) {
    const baseSlug = this.slugify(dto.name);
    const clash = await this.prisma.community.findUnique({ where: { slug: baseSlug } });
    const slug = clash ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

    const community = await this.prisma.community.create({
      data: {
        name: dto.name.trim(),
        slug,
        description: dto.description || null,
        guidelines: dto.guidelines || '',
        iconEmoji: this.guessEmoji(dto.name, dto.iconEmoji),
        creatorId: userId,
        memberships: {
          create: [{ userId, role: 'owner' } as any],
        },
      },
      include: { _count: { select: { memberships: true } } },
    });

    return this.formatCommunity(community, userId, true);
  }

  async listAll(currentUserId?: string, onlyMine = false) {
    const communities = await this.prisma.community.findMany({
      where: {
        isActive: true,
        ...(onlyMine
          ? { memberships: { some: { userId: currentUserId } } }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        _count: { select: { memberships: true, posts: true } },
        memberships: currentUserId
          ? { where: { userId: currentUserId }, select: { userId: true } }
          : false,
        creator: { include: { profile: true } },
      },
      take: 50,
    });

    return communities.map((c) =>
      this.formatCommunity(c, currentUserId, Boolean((c as any).memberships?.length)),
    );
  }

  async getById(communityIdOrSlug: string, currentUserId?: string) {
    const community = await this.prisma.community.findFirst({
      where: {
        OR: [{ id: communityIdOrSlug }, { slug: communityIdOrSlug }],
        isActive: true,
      },
      include: {
        _count: { select: { memberships: true, posts: true } },
        memberships: currentUserId
          ? { where: { userId: currentUserId }, select: { userId: true, role: true } }
          : false,
        creator: { include: { profile: true } },
      },
    });

    if (!community) {
      throw new NotFoundException('Community not found.');
    }

    const isMember = Boolean(
      (community as any).memberships?.some((m: any) => m.userId === currentUserId),
    );
    // Only members get the guidelines verbatim; visitors see a preview prompt to join
    const guidelines = isMember
      ? community.guidelines
      : community.guidelines.split('\n').slice(0, 2).join('\n');

    return { ...this.formatCommunity(community, currentUserId, isMember), guidelines };
  }

  async getMembers(communityIdOrSlug: string, currentUserId?: string) {
    const community = await this.prisma.community.findFirst({
      where: {
        OR: [{ id: communityIdOrSlug }, { slug: communityIdOrSlug }],
      },
      include: {
        memberships: {
          orderBy: { joinedAt: 'asc' },
          include: { user: { include: { profile: true } } },
        },
      },
    });
    if (!community) {
      throw new NotFoundException('Community not found.');
    }

    return community.memberships.map((m) => ({
      userId: m.userId,
      username: m.user.profile?.username || 'sister',
      displayName: m.user.profile?.displayName || 'Sister',
      avatarUrl: m.user.profile?.avatarUrl,
      role: m.role,
      joinedAt: m.joinedAt,
      isMe: m.userId === currentUserId,
    }));
  }

  async join(communityIdOrSlug: string, userId: string) {
    const community = await this.prisma.community.findFirst({
      where: { OR: [{ id: communityIdOrSlug }, { slug: communityIdOrSlug }], isActive: true },
    });
    if (!community) {
      throw new NotFoundException('Community not found.');
    }

    const existing = await this.prisma.communityMembership.findUnique({
      where: { communityId_userId: { communityId: community.id, userId } },
    });
    if (existing) {
      throw new ConflictException('You already belong to this community 🌸');
    }

    await this.prisma.communityMembership.create({
      data: { communityId: community.id, userId, role: 'member' },
    });

    return { message: `Welcome to ${community.name} ${community.iconEmoji}`, communityId: community.id };
  }

  async leave(communityIdOrSlug: string, userId: string) {
    const community = await this.prisma.community.findFirst({
      where: { OR: [{ id: communityIdOrSlug }, { slug: communityIdOrSlug }] },
    });
    if (!community) {
      throw new NotFoundException('Community not found.');
    }

    const membership = await this.prisma.communityMembership.findUnique({
      where: { communityId_userId: { communityId: community.id, userId } },
    });
    if (!membership) {
      throw new NotFoundException('You are not a member of this community.');
    }
    if (membership.role === 'owner') {
      throw new ForbiddenException(
        'Community creators cannot leave their own community. It exists while you do 🌷',
      );
    }

    await this.prisma.communityMembership.delete({
      where: { communityId_userId: { communityId: community.id, userId } },
    });

    return { message: `You left ${community.name}.`, communityId: community.id };
  }

  private formatCommunity(c: any, currentUserId?: string, isJoined = false) {
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      guidelines: undefined as string | undefined, // set by callers that load it
      iconEmoji: c.iconEmoji,
      bannerColor: c.bannerColor,
      createdAt: c.createdAt,
      memberCount: c._count?.memberships ?? c.memberships?.length ?? 0,
      postsCount: c._count?.posts ?? 0,
      isJoined,
      isOwner: c.creatorId === currentUserId,
      creator: {
        username: c.creator?.profile?.username || 'sister',
        displayName: c.creator?.profile?.displayName || 'Sister',
      },
    };
  }
}
