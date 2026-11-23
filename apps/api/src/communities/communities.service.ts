import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommunityDto } from './dto/create-community.dto';
import { OFFICIAL_COMMUNITIES } from './official-communities';

@Injectable()
export class CommunitiesService implements OnModuleInit {
  private readonly logger = new Logger(CommunitiesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.syncOfficialCommunities();
    } catch (err) {
      // Never block the API from starting over this
      this.logger.error('Could not sync official communities', err as any);
    }
  }

  /**
   * Make sure every official community exists and matches official-communities.ts
   * (name, line, picture, colour, order). Safe to run on every start.
   */
  async syncOfficialCommunities() {
    const owner =
      (await this.prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' }, orderBy: { createdAt: 'asc' } })) ||
      (await this.prisma.user.findFirst({ orderBy: { createdAt: 'asc' } }));
    if (!owner) {
      this.logger.warn('No users yet, so official communities were not created.');
      return;
    }

    for (const [index, c] of OFFICIAL_COMMUNITIES.entries()) {
      const fields = {
        name: c.name,
        description: c.description,
        iconEmoji: c.iconEmoji,
        bannerColor: c.color,
        section: c.section ?? null,
        sortOrder: index,
        isOfficial: true,
        isActive: true,
        keepPostsInside: c.keepPostsInside ?? false,
      };
      await this.prisma.community.upsert({
        where: { slug: c.slug },
        update: fields,
        create: { ...fields, slug: c.slug, creatorId: owner.id },
      });
    }
    this.logger.log(`Official communities ready (${OFFICIAL_COMMUNITIES.length}).`);
  }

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

  /**
   * The official communities in their set order. "mine" = the ones she joined;
   * otherwise the full list minus any she chose to hide.
   */
  async listAll(currentUserId?: string, onlyMine = false) {
    const communities = await this.prisma.community.findMany({
      where: {
        isActive: true,
        isOfficial: true,
        ...(onlyMine
          ? { memberships: { some: { userId: currentUserId } } }
          : currentUserId
            ? { hiddenBy: { none: { userId: currentUserId } } }
            : {}),
      },
      orderBy: [{ sortOrder: 'asc' }],
      include: {
        _count: { select: { memberships: true, posts: true } },
        memberships: currentUserId
          ? { where: { userId: currentUserId }, select: { userId: true } }
          : false,
        creator: { include: { profile: true } },
      },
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
    // Tapping Join twice is fine: she's simply already in
    if (!existing) {
      await this.prisma.communityMembership.create({
        data: { communityId: community.id, userId, role: 'member' },
      });
    }

    return { message: `Welcome to ${community.name}!`, communityId: community.id, isJoined: true };
  }

  /** "Hide": take this community out of her list. */
  async hide(communityIdOrSlug: string, userId: string) {
    const community = await this.prisma.community.findFirst({
      where: { OR: [{ id: communityIdOrSlug }, { slug: communityIdOrSlug }] },
    });
    if (!community) {
      throw new NotFoundException('Community not found.');
    }
    await this.prisma.communityHide.upsert({
      where: { communityId_userId: { communityId: community.id, userId } },
      update: {},
      create: { communityId: community.id, userId },
    });
    return { message: "Got it. We won't show this one.", communityId: community.id };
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
      // Already out — nothing to do
      return { message: `You left ${community.name}.`, communityId: community.id, isJoined: false };
    }
    if (membership.role === 'owner') {
      throw new ForbiddenException(
        'Community creators cannot leave their own community. It exists while you do',
      );
    }

    await this.prisma.communityMembership.delete({
      where: { communityId_userId: { communityId: community.id, userId } },
    });

    return { message: `You left ${community.name}.`, communityId: community.id, isJoined: false };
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
      section: c.section ?? null,
      createdAt: c.createdAt,
      // Member counts are deliberately not shown anywhere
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
