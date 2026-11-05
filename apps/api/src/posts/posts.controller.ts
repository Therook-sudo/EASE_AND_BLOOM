import { Controller, Post, Get, Delete, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { VotePollDto } from './dto/vote-poll.dto';
import { FeedQueryDto } from './dto/feed-query.dto';
import { ReactPostDto } from './dto/react-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { QuizVerifiedGuard } from '../auth/guards/quiz-verified.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Community Posts & Discussions')
@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a post, question, or poll' })
  async create(@CurrentUser() user: any, @Body() dto: CreatePostDto) {
    return this.postsService.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get community feed filtered by topic tags' })
  async getFeed(@Query() query: FeedQueryDto, @Req() req: any) {
    // Optional auth token extraction for personalized reaction & vote state
    const currentUserId = req.user?.id;
    return this.postsService.getFeed(query, currentUserId);
  }

  @Get('tags')
  @ApiOperation({ summary: 'Get active topic tags' })
  async getTags() {
    return this.postsService.getTags();
  }

  @Get('user/bookmarks')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user bookmarked posts' })
  async getUserBookmarks(@CurrentUser() user: any) {
    return this.postsService.getUserBookmarks(user.id);
  }

  @Get('user/my-posts')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user published posts' })
  async getUserPosts(@CurrentUser() user: any) {
    return this.postsService.getUserPosts(user.id);
  }

  @Get('by/:userId')
  @ApiOperation({ summary: 'Get a member\'s published posts (public profile view)' })
  async getPublicUserPosts(@Param('userId') userId: string) {
    return this.postsService.getUserPosts(userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get post by ID' })
  async getPost(@Param('id') id: string, @Req() req: any) {
    const currentUserId = req.user?.id;
    return this.postsService.getPostById(id, currentUserId);
  }

  @Post(':id/poll/vote')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Vote on an interactive poll' })
  async votePoll(@Param('id') id: string, @CurrentUser() user: any, @Body() dto: VotePollDto) {
    return this.postsService.votePoll(id, dto.optionId, user.id);
  }

  @Post(':id/reactions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Toggle supportive reaction (like, hug_support, bookmark)' })
  async toggleReaction(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: ReactPostDto,
  ) {
    return this.postsService.toggleReaction(id, user.id, dto.reactionType);
  }

  @Post(':id/bookmark')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Toggle bookmark on a post' })
  async toggleBookmark(@Param('id') id: string, @CurrentUser() user: any) {
    return this.postsService.toggleReaction(id, user.id, 'bookmark');
  }

  @Post(':id/comments')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a supportive comment or nested reply to a post' })
  async createComment(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: CreateCommentDto,
  ) {
    return this.postsService.createComment(id, user.id, dto);
  }

  @Get(':id/comments')
  @ApiOperation({ summary: 'Get threaded comments for a post' })
  async getComments(@Param('id') id: string, @Req() req: any) {
    const currentUserId = req.user?.id;
    return this.postsService.getComments(id, currentUserId);
  }

  @Post('comments/:commentId/like')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send love to a comment' })
  async likeComment(@Param('commentId') commentId: string, @CurrentUser() user: any) {
    return this.postsService.toggleCommentLike(commentId, user.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a post' })
  async deletePost(@Param('id') id: string, @CurrentUser() user: any) {
    return this.postsService.deletePost(id, user.id, user.role);
  }
}
