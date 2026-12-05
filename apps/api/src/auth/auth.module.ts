import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { QuizVerifiedGuard } from './guards/quiz-verified.guard';
import { RolesGuard } from './guards/roles.guard';
import { UploadsModule } from '../uploads/uploads.module';
import { EmailModule } from '../email/email.module';
import { jwtSecret } from '../common/secrets';
import { SeedAccountGuard } from './seed-account-guard.service';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    UploadsModule,
    EmailModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: jwtSecret(),
        signOptions: { expiresIn: '14d' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, QuizVerifiedGuard, RolesGuard, SeedAccountGuard],
  exports: [AuthService, JwtStrategy, QuizVerifiedGuard, RolesGuard],
})
export class AuthModule {}
