import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';
import { ChallengeService } from './challenge.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

class AddInviteDto {
  @IsString()
  @MaxLength(40)
  username!: string;
}

@ApiTags('Challenge')
@ApiBearerAuth()
@Controller('challenge')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ChallengeController {
  constructor(private readonly challenge: ChallengeService) {}

  @Get('me')
  @ApiOperation({ summary: "Her challenge page: today's task, her points, the 25-day tracker and her invites" })
  me(@CurrentUser() user: any) {
    return this.challenge.getMyChallenge(user.id);
  }

  @Get('badge')
  @ApiOperation({ summary: "Whether today's task is still to do (the dot on the trophy)" })
  badge(@CurrentUser() user: any) {
    return this.challenge.getBadge(user.id);
  }

  @Post('join')
  join(@CurrentUser() user: any) {
    return this.challenge.join(user.id);
  }

  @Post('check')
  @ApiOperation({ summary: "\"I've done it\": check today's task now" })
  check(@CurrentUser() user: any) {
    return this.challenge.checkToday(user.id);
  }

  @Get('celebrations')
  @ApiOperation({ summary: 'Tasks completed since she last looked (shown once as "Day 6 done! +3 points")' })
  celebrations(@CurrentUser() user: any) {
    return this.challenge.takeCelebrations(user.id);
  }

  @Get('usernames')
  usernames(@CurrentUser() user: any, @Query('q') q: string) {
    return this.challenge.searchUsernames(user.id, q);
  }

  @Post('invites')
  addInvite(@CurrentUser() user: any, @Body() dto: AddInviteDto) {
    return this.challenge.addInvite(user.id, dto.username);
  }

  @Get('standings')
  @Roles('SUPER_ADMIN', 'CRISIS_LEAD')
  @ApiOperation({ summary: 'Admin only: everyone by points, ties broken by who reached her score first' })
  standings() {
    return this.challenge.getStandings();
  }
}
