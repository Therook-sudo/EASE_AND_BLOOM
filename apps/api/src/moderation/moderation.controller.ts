import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ModerationService } from './moderation.service';
import { ResolveFlagDto, AckCrisisDto } from './dto/resolve-flag.dto';
import { TestScanDto } from './dto/test-scan.dto';
import { SendOutreachDto } from './dto/send-outreach.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

/** Everyone who may handle member reports. */
const MODERATOR_ROLES = ['MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN'] as const;
/** Confidential crisis care is limited to leads and the founder. */
const CRISIS_ROLES = ['CRISIS_LEAD', 'SUPER_ADMIN'] as const;

@ApiTags('Content Safety & Crisis Care')
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @Post('test-scan')
  @ApiOperation({ summary: 'Test the 2-Stage Contextual Classifier on sample text' })
  testScan(@Body() dto: TestScanDto) {
    return this.moderationService.evaluateContent(dto.text, dto.isAnonymous);
  }

  @Get('queue')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...MODERATOR_ROLES)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get pending Tier 1 & Tier 2 review items' })
  async getModerationQueue(@CurrentUser() user: any) {
    return this.moderationService.getModerationQueue(user.role);
  }

  @Post('queue/:flagId/resolve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...MODERATOR_ROLES)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Resolve a flagged post (restore, confirm removal, dismiss)' })
  async resolveFlag(
    @Param('flagId') flagId: string,
    @Body() dto: ResolveFlagDto,
    @CurrentUser() user: any,
  ) {
    return this.moderationService.resolveFlag(flagId, dto.action, dto.notes, user.id);
  }

  @Get('crisis-alerts')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...CRISIS_ROLES)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get active Tier 3 Crisis Escalation alerts (Confidential)' })
  async getCrisisAlerts(@CurrentUser() user: any) {
    return this.moderationService.getCrisisAlerts(user.role);
  }

  @Post('crisis-alerts/:id/outreach')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...CRISIS_ROLES)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send the warm check-in DM and record the crisis outreach' })
  async sendCrisisOutreach(
    @Param('id') id: string,
    @Body() dto: SendOutreachDto,
    @CurrentUser() user: any,
  ) {
    return this.moderationService.sendCrisisOutreach(id, user.id, user.role, dto.message);
  }

  @Post('crisis-alerts/:id/ack')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...CRISIS_ROLES)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Acknowledge crisis alert and log empathetic check-in' })
  async acknowledgeCrisis(
    @Param('id') id: string,
    @Body() dto: AckCrisisDto,
    @CurrentUser() user: any,
  ) {
    return this.moderationService.acknowledgeCrisis(id, user.id, dto.notes);
  }

  @Post('prune-old-logs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Run 60-day privacy auto-pruning' })
  async pruneOldLogs(@CurrentUser() user: any) {
    return this.moderationService.pruneOldCrisisLogs();
  }
}
