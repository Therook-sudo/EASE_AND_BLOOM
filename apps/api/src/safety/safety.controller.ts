import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SafetyService } from './safety.service';
import { BanWebsiteDto, BlockDto, CreateReportDto, ResolveReportDto } from './dto/safety.dto';

@ApiTags('Safety: report, block, mute')
@Controller()
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SafetyController {
  constructor(private readonly safety: SafetyService) {}

  @Post('reports')
  @ApiOperation({ summary: 'Report a post, reply, profile or message' })
  report(@CurrentUser() user: any, @Body() dto: CreateReportDto) {
    return this.safety.report(user.id, dto);
  }

  @Get('safety/me')
  @ApiOperation({ summary: 'Who you have blocked or muted' })
  mine(@CurrentUser() user: any) {
    return this.safety.listBlockedAndMuted(user.id);
  }

  @Get('safety/with/:userId')
  @ApiOperation({ summary: 'Whether you blocked/muted her, or she blocked you' })
  flags(@CurrentUser() user: any, @Param('userId') userId: string) {
    return this.safety.relationshipFlags(user.id, userId);
  }

  @Post('safety/block/:userId')
  block(@CurrentUser() user: any, @Param('userId') userId: string, @Body() dto: BlockDto) {
    return this.safety.block(user.id, userId, dto.reason);
  }

  @Delete('safety/block/:userId')
  unblock(@CurrentUser() user: any, @Param('userId') userId: string) {
    return this.safety.unblock(user.id, userId);
  }

  @Post('safety/mute/:userId')
  mute(@CurrentUser() user: any, @Param('userId') userId: string) {
    return this.safety.mute(user.id, userId);
  }

  @Delete('safety/mute/:userId')
  unmute(@CurrentUser() user: any, @Param('userId') userId: string) {
    return this.safety.unmute(user.id, userId);
  }

  // ---------- Moderators ----------

  @Get('moderation/reports')
  @ApiOperation({ summary: 'Moderators: reports (status=open|actioned|dismissed|all)' })
  listReports(@CurrentUser() user: any, @Query('status') status?: string) {
    return this.safety.listReports(user.role, status || 'open');
  }

  @Post('moderation/reports/:id/resolve')
  @ApiOperation({ summary: 'Moderators: dismiss, remove content, suspend account, or ban the website' })
  resolve(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: ResolveReportDto) {
    return this.safety.resolveReport(user.role, user.id, id, dto.action, dto.note);
  }

  @Get('moderation/banned-websites')
  bannedWebsites(@CurrentUser() user: any) {
    return this.safety.listBannedWebsites(user.role);
  }

  @Post('moderation/banned-websites')
  banWebsite(@CurrentUser() user: any, @Body() dto: BanWebsiteDto) {
    return this.safety.banWebsite(user.role, user.id, dto.domain, dto.reason);
  }

  @Delete('moderation/banned-websites/:domain')
  unbanWebsite(@CurrentUser() user: any, @Param('domain') domain: string) {
    return this.safety.unbanWebsite(user.role, domain);
  }
}
