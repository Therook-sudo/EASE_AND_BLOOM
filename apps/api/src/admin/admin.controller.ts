import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { SetRoleDto } from './dto/set-role.dto';
import { SetSuspensionDto } from './dto/set-suspension.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  @Roles('SUPER_ADMIN', 'CRISIS_LEAD')
  @ApiOperation({ summary: 'Sign-up and activity analytics for the admin dashboard' })
  async overview() {
    return this.adminService.getOverview();
  }

  @Get('insights')
  @Roles('SUPER_ADMIN', 'CRISIS_LEAD')
  @ApiOperation({ summary: 'What members love (last 30 days): topics, communities, post types, top posts, active hours' })
  async insights() {
    return this.adminService.getInsights();
  }

  @Get('members')
  @Roles('SUPER_ADMIN', 'CRISIS_LEAD')
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'sort', required: false, enum: ['newest', 'active', 'quiet'] })
  @ApiOperation({ summary: 'All members with role, verification status and last seen (emails are admin-only)' })
  async members(
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('sort') sort?: string,
  ) {
    return this.adminService.listMembers(search, page, sort);
  }

  @Patch('members/:id/role')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: "Change a member's role (founder only)" })
  async setRole(@Param('id') id: string, @Body() dto: SetRoleDto, @CurrentUser() user: any) {
    return this.adminService.setMemberRole(user.id, id, dto.role);
  }

  @Patch('members/:id/suspension')
  @Roles('SUPER_ADMIN', 'CRISIS_LEAD')
  @ApiOperation({ summary: 'Suspend or restore a member account' })
  async setSuspension(@Param('id') id: string, @Body() dto: SetSuspensionDto, @CurrentUser() user: any) {
    return this.adminService.setMemberSuspension(user.id, id, dto.suspended, dto.reason);
  }

  @Get('notes')
  @Roles('MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN')
  @ApiQuery({ name: 'status', required: false, enum: ['NEEDS_MORE_RATINGS', 'CURRENTLY_RATED_HELPFUL', 'NOT_HELPFUL'] })
  @ApiOperation({ summary: 'Community Notes with rating counts, for staff oversight' })
  async notes(@Query('status') status?: string) {
    return this.adminService.listNotes(status);
  }

  @Delete('notes/:id')
  @Roles('MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Remove a Community Note that breaks the guidelines' })
  async removeNote(@Param('id') id: string) {
    return this.adminService.removeNote(id);
  }

  @Post('test-email')
  @Roles('SUPER_ADMIN', 'CRISIS_LEAD')
  @ApiOperation({ summary: 'Send a test email to the signed-in admin' })
  async testEmail(@CurrentUser() user: any) {
    return this.adminService.sendTestEmail(user.id);
  }
}
