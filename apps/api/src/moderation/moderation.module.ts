import { Module } from '@nestjs/common';
import { ModerationService } from './moderation.service';
import { ModerationController } from './moderation.controller';
import { ModerationAiService } from './moderation-ai.service';

@Module({
  controllers: [ModerationController],
  providers: [ModerationService, ModerationAiService],
  exports: [ModerationService],
})
export class ModerationModule {}
