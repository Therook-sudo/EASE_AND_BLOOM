import { Module } from '@nestjs/common';
import { TrendsService } from './trends.service';
import { TrendWriterService } from './trend-writer.service';
import { TrendsController } from './trends.controller';
import { TrendsAdminController } from './trends-admin.controller';
import { AuthModule } from '../auth/auth.module';
import { ModerationModule } from '../moderation/moderation.module';

@Module({
  imports: [AuthModule, ModerationModule],
  controllers: [TrendsController, TrendsAdminController],
  providers: [TrendsService, TrendWriterService],
  exports: [TrendsService],
})
export class TrendsModule {}
