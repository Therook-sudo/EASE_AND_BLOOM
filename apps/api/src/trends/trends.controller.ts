import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { TrendsService } from './trends.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  CreateTrendCommentDto,
  UpdateTrendCommentDto,
} from './dto/trend-comment.dto';

@ApiTags('Explore Trends')
@Controller('trends')
export class TrendsController {
  constructor(private readonly trends: TrendsService) {}

  @Get('categories')
  @ApiOperation({ summary: 'The Explore trend tabs' })
  categories() {
    // Just what the tabs need (the source list stays on the server)
    return this.trends.categories().map(({ key, label, emoji, accent }) => ({ key, label, emoji, accent }));
  }

  @Get('activity')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Trends members are talking about, for the home feed (members only)' })
  activity(@CurrentUser() user: any, @Query('limit') limit?: string) {
    return this.trends.getActivity(user?.id, limit ? Number(limit) : 6);
  }

  @Get('for-you')
  @ApiOperation({ summary: 'One fresh story from every Explore category' })
  forYou() {
    return this.trends.getForYou();
  }

  @Get()
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiOperation({ summary: "Latest stories for one category (today's six by default)" })
  async list(@Query('category') category?: string, @Query('limit') limit?: string) {
    const rows = await this.trends.listByCategory(category || 'NEWS', limit ? Number(limit) : 6);
    return { items: rows };
  }

  @Get(':id/comments')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Comments and replies on a trend' })
  comments(@Param('id') id: string, @CurrentUser() user: any) {
    return this.trends.getComments(id, user?.id);
  }

  @Post(':id/comments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Leave a comment or reply on a trend' })
  createComment(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: CreateTrendCommentDto,
  ) {
    return this.trends.createComment(id, user.id, dto);
  }

  @Patch('comments/:commentId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Edit your own trend comment' })
  updateComment(
    @Param('commentId') commentId: string,
    @CurrentUser() user: any,
    @Body() dto: UpdateTrendCommentDto,
  ) {
    return this.trends.updateComment(commentId, user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One trend story' })
  one(@Param('id') id: string) {
    return this.trends.getById(id);
  }
}
