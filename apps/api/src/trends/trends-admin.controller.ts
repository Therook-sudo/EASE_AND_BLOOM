import {
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TrendsService } from './trends.service';
import { CreateTrendDto, UpdateTrendDto } from './dto/trend.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

/**
 * Editorial API for the team. The admin screen itself is maintained separately;
 * these routes let it (or a small script) publish and schedule stories.
 */
@ApiTags('Explore Trends (editorial)')
@ApiBearerAuth()
@Controller('admin/trends')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TrendsAdminController {
  constructor(private readonly trends: TrendsService) {}

  @Post()
  @Roles('MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Publish a trend story' })
  create(@Body() dto: CreateTrendDto) {
    return this.trends.adminCreate(dto);
  }

  @Patch(':id')
  @Roles('MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Edit or schedule a trend story' })
  update(@Param('id') id: string, @Body() dto: UpdateTrendDto) {
    return this.trends.adminUpdate(id, dto);
  }

  @Delete(':id')
  @Roles('MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Hide a trend story' })
  remove(@Param('id') id: string) {
    return this.trends.adminDelete(id);
  }

  @Post('refresh')
  @Roles('MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN')
  @ApiOperation({ summary: 'Pull fresh stories from Google News now' })
  refresh() {
    return this.trends.refreshFromFeeds(true);
  }
}
