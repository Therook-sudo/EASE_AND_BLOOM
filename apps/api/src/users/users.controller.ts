import { Controller, Get, Patch, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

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
  @ApiOperation({ summary: 'Follow or unfollow a sister' })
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

  @Get(':id/followers')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "List a member's followers (IG/X-style)" })
  async getFollowers(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.getFollowers(id, user.id);
  }

  @Get(':id/following')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "List who a member follows (IG/X-style)" })
  async getFollowing(@Param('id') id: string, @CurrentUser() user: any) {
    return this.usersService.getFollowing(id, user.id);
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
  @ApiOperation({ summary: 'Get public member profile and statistics' })
  async getPublicProfile(@Param('username') username: string) {
    return this.usersService.getPublicProfile(username);
  }
}
