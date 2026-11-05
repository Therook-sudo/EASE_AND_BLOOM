import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DmsController } from './dms.controller';
import { DmsService } from './dms.service';
import { DmsGateway } from './dms.gateway';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'ease-and-bloom-super-secret-key-2026',
    }),
  ],
  controllers: [DmsController],
  providers: [DmsService, DmsGateway],
  exports: [DmsService],
})
export class DmsModule {}
