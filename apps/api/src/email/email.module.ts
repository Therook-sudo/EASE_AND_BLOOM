import { Module } from '@nestjs/common';
import { EmailPreferencesController } from './email-preferences.controller';
import { EmailPreferencesService } from './email-preferences.service';
import { EmailSenderService } from './email-sender.service';
import { EmailJobsService } from './email-jobs.service';

@Module({
  controllers: [EmailPreferencesController],
  providers: [EmailPreferencesService, EmailSenderService, EmailJobsService],
  exports: [EmailPreferencesService, EmailSenderService],
})
export class EmailModule {}
