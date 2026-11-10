import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { CommunitiesService } from './communities.service';
import { CreateCommunityDto } from './dto/create-community.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentUserOptional } from '../auth/decorators/current-user-optional.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

class ListCommunitiesQuery {
  @ApiPropertyOptional({ description: "Set to 'mine' to list only joined communities." })
  @IsOptional()
  @IsString()
  filter?: string;
}

@ApiTags('Communities')
@Controller('communities')
export class CommunitiesController {
  constructor(private readonly communitiesService: CommunitiesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create a community (admins only; members join the official list instead)',
  })
  async create(@CurrentUser() user: any, @Body() dto: CreateCommunityDto) {
    return this.communitiesService.create(user.id, dto);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Browse communities (use ?filter=mine for your memberships)' })
  async list(
    @CurrentUserOptional() user: any,
    @Query() query: ListCommunitiesQuery,
  ) {
    return this.communitiesService.listAll(user?.id, query.filter === 'mine');
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Communities you belong to (for the home strip)' })
  async myCommunities(@CurrentUser() user: any) {
    return this.communitiesService.listAll(user.id, true);
  }

  @Get(':idOrSlug/members')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'See who belongs to a community' })
  async getMembers(@Param('idOrSlug') idOrSlug: string, @CurrentUser() user: any) {
    return this.communitiesService.getMembers(idOrSlug, user.id);
  }

  @Get(':idOrSlug')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Community details (members see full guidelines)' })
  async getById(
    @Param('idOrSlug') idOrSlug: string,
    @CurrentUserOptional() user: any,
  ) {
    return this.communitiesService.getById(idOrSlug, user?.id);
  }

  @Post(':idOrSlug/join')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Join a community (agreeing to its guidelines)' })
  async join(@Param('idOrSlug') idOrSlug: string, @CurrentUser() user: any) {
    return this.communitiesService.join(idOrSlug, user.id);
  }

  @Post(':idOrSlug/hide')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Hide a community from your list (\"We won't show this one\")" })
  async hide(@Param('idOrSlug') idOrSlug: string, @CurrentUser() user: any) {
    return this.communitiesService.hide(idOrSlug, user.id);
  }

  @Post(':idOrSlug/leave')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Leave a community' })
  async leave(@Param('idOrSlug') idOrSlug: string, @CurrentUser() user: any) {
    return this.communitiesService.leave(idOrSlug, user.id);
  }
}
