import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DmsService } from './dms.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { QuizVerifiedGuard } from '../auth/guards/quiz-verified.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Direct Messages (1-on-1 Community Chats)')
@Controller('dms')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DmsController {
  constructor(private readonly dmsService: DmsService) {}

  @Post('conversations')
  @ApiOperation({
    summary: 'Start or open a conversation with a sister (Enforces Mutual-Follows Privacy)',
  })
  async getOrCreateConversation(
    @CurrentUser() user: any,
    @Body() dto: CreateConversationDto,
  ) {
    return this.dmsService.getOrCreateConversation(user.id, dto.recipientId);
  }

  @Get('conversations')
  @ApiOperation({ summary: 'List all direct message conversations for current sister' })
  async getConversations(@CurrentUser() user: any) {
    return this.dmsService.getConversations(user.id);
  }

  @Get('requests')
  @ApiOperation({ summary: 'List incoming message requests waiting for your acceptance' })
  async getMessageRequests(@CurrentUser() user: any) {
    return this.dmsService.getMessageRequests(user.id);
  }

  @Post('conversations/:id/accept')
  @ApiOperation({ summary: 'Accept an incoming message request (Instagram-style)' })
  async acceptRequest(@Param('id') id: string, @CurrentUser() user: any) {
    return this.dmsService.acceptMessageRequest(id, user.id);
  }

  @Post('conversations/:id/decline')
  @ApiOperation({ summary: 'Decline an incoming message request' })
  async declineRequest(@Param('id') id: string, @CurrentUser() user: any) {
    return this.dmsService.declineMessageRequest(id, user.id);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Get message history for a conversation thread' })
  async getConversationMessages(
    @Param('id') id: string,
    @CurrentUser() user: any,
  ) {
    return this.dmsService.getConversationMessages(id, user.id);
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send a warm direct message to a conversation thread' })
  async sendMessage(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: SendMessageDto,
  ) {
    return this.dmsService.sendMessage(id, user.id, dto);
  }
}
