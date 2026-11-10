import { Global, Module } from '@nestjs/common';
import { SafetyService } from './safety.service';
import { LinkSafetyService } from './link-safety.service';
import { SafetyController } from './safety.controller';

@Global()
@Module({
  controllers: [SafetyController],
  providers: [SafetyService, LinkSafetyService],
  exports: [SafetyService, LinkSafetyService],
})
export class SafetyModule {}
