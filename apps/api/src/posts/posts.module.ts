import { Module } from '@nestjs/common';
import { WelcomePostService } from './welcome-post.service';
import { PostsService } from './posts.service';
import { PostsController } from './posts.controller';
import { HashtagsController } from './hashtags.controller';
import { AuthModule } from '../auth/auth.module';
import { ModerationModule } from '../moderation/moderation.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [AuthModule, ModerationModule, NotificationsModule],
  controllers: [PostsController, HashtagsController],
  providers: [PostsService, WelcomePostService],
  exports: [PostsService],
})
export class PostsModule {}
