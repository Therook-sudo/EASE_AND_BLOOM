import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';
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

  @Post('test-email')
  @Roles('SUPER_ADMIN', 'CRISIS_LEAD')
  @ApiOperation({ summary: 'Send a test email to the signed-in admin' })
  async testEmail(@CurrentUser() user: any) {
    return this.adminService.sendTestEmail(user.id);
  }
}
