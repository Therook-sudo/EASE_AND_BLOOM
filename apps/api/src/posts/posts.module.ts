import { Module } from '@nestjs/common';
import { PostsService } from './posts.service';
import { PostsController } from './posts.controller';
import { HashtagsController } from './hashtags.controller';
import { AuthModule } from '../auth/auth.module';
import { ModerationModule } from '../moderation/moderation.module';

@Module({
  imports: [AuthModule, ModerationModule],
  controllers: [PostsController, HashtagsController],
  providers: [PostsService],
  exports: [PostsService],
})
export class PostsModule {}
