import { Controller, Get, Patch, Post, Body, Param, Query, UseGuards, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentUserOptional } from '../auth/decorators/current-user-optional.decorator';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';

@ApiTags('Member Profiles')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current member profile with private settings' })
  async getMyProfile(@CurrentUser() user: any) {
    return this.usersService.getMyProfile(user.id);
  }

  @Patch('profile/me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update profile, bio, quiet hours, and DM privacy' })
  async updateMyProfile(@CurrentUser() user: any, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateMyProfile(user.id, dto);
  }

  @Get('check-username')
  @ApiOperation({ summary: 'Check if a username handle is available' })
  async checkUsername(@Query('username') username: string) {
    return this.usersService.checkUsernameAvailable(username);
  }

  @Post(':id/follow')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Ask to follow, take back a request, or unfollow' })
  async toggleFollow(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.toggleFollow(user.id, id);
  }

  @Get(':id/follow-status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Check mutual follow relationship status with a sister' })
  async getFollowStatus(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.getFollowStatus(user.id, id);
  }

  @Get('follow-requests')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Sisters waiting for you to accept their follow request' })
  async getFollowRequests(@CurrentUser() user: any) {
    return this.usersService.getFollowRequests(user.id);
  }

  @Post(':id/follow-request/accept')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Accept her follow request: you are connected and can message' })
  async acceptFollowRequest(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.acceptFollowRequest(user.id, id);
  }

  @Post(':id/follow-request/decline')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Not now: quietly close her follow request' })
  async declineFollowRequest(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.declineFollowRequest(user.id, id);
  }

  @Get('connections/mutuals')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get list of mutual sisters for direct messaging' })
  async getMutuals(@CurrentUser() user: any) {
    return this.usersService.getMutuals(user.id);
  }

  @Get('connections/suggestions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Suggest sisters to connect with (or search by name) so you can message them' })
  async getSuggestions(
    @CurrentUser() user: any,
    @Query('limit') limit?: string,
    @Query('q') q?: string,
  ) {
    return this.usersService.getConnectionSuggestions(user.id, Number(limit) || 6, q);
  }

  @Get(':username')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Get a member profile (members only)' })
  async getPublicProfile(@Param('username') username: string, @CurrentUserOptional() user?: any) {
    // Profiles are for members only, for privacy
    if (!user) throw new UnauthorizedException('Sign up or log in to see member profiles.');
    return this.usersService.getPublicProfile(username);
  }
}
