import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DmsController } from './dms.controller';
import { DmsService } from './dms.service';
import { DmsGateway } from './dms.gateway';
import { PrismaModule } from '../prisma/prisma.module';
import { jwtSecret } from '../common/secrets';

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: jwtSecret(),
    }),
  ],
  controllers: [DmsController],
  providers: [DmsService, DmsGateway],
  exports: [DmsService],
})
export class DmsModule {}
