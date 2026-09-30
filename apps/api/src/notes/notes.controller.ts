import { Controller, Post, Get, Body, Param, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotesService } from './notes.service';
import { ProposeNoteDto } from './dto/propose-note.dto';
import { RateNoteDto } from './dto/rate-note.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { QuizVerifiedGuard } from '../auth/guards/quiz-verified.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Community Notes (X-Style Fact-Checking)')
@Controller('notes')
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Post('propose')
  @UseGuards(JwtAuthGuard, QuizVerifiedGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Propose a community context note on a post' })
  async proposeNote(@CurrentUser() user: any, @Body() dto: ProposeNoteDto) {
    return this.notesService.proposeNote(user.id, dto);
  }

  @Get('post/:postId')
  @ApiOperation({ summary: 'Get all community notes associated with a post' })
  async getNotesForPost(@Param('postId') postId: string, @Req() req: any) {
    const currentUserId = req.user?.id;
    return this.notesService.getNotesForPost(postId, currentUserId);
  }

  @Get('review-queue')
  @UseGuards(JwtAuthGuard, QuizVerifiedGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get proposed community notes awaiting peer strawpoll review' })
  async getReviewQueue(@CurrentUser() user: any) {
    return this.notesService.getReviewQueue(user.id);
  }

  @Post(':id/rate')
  @UseGuards(JwtAuthGuard, QuizVerifiedGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Rate a proposed community note with consensus reasons' })
  async rateNote(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: RateNoteDto,
  ) {
    return this.notesService.rateNote(id, user.id, dto);
  }
}
