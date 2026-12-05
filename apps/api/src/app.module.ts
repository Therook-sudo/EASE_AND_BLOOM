import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MailModule } from './mail/mail.module';
import { EmailModule } from './email/email.module';
import { SafetyModule } from './safety/safety.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PostsModule } from './posts/posts.module';
import { ModerationModule } from './moderation/moderation.module';
import { NotesModule } from './notes/notes.module';
import { DmsModule } from './dms/dms.module';
import { UploadsModule } from './uploads/uploads.module';
import { NotificationsModule } from './notifications/notifications.module';
import { CommunitiesModule } from './communities/communities.module';
import { AdminModule } from './admin/admin.module';
import { PushModule } from './push/push.module';
import { MediaModule } from './media/media.module';
import { TrendsModule } from './trends/trends.module';
import { ChallengeModule } from './challenge/challenge.module';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    MailModule,
    EmailModule,
    SafetyModule,
    AuthModule,
    UsersModule,
    PostsModule,
    ModerationModule,
    NotesModule,
    DmsModule,
    UploadsModule,
    NotificationsModule,
    CommunitiesModule,
    AdminModule,
    PushModule,
    MediaModule,
    TrendsModule,
    ChallengeModule,
  ],
})
export class AppModule {}
