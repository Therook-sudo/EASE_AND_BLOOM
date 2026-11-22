import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsObject, IsString } from 'class-validator';
import { PushService } from './push.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

class SubscribeDto {
  @IsString()
  endpoint: string;

  @IsObject()
  keys: { p256dh: string; auth: string };
}

class UnsubscribeDto {
  @IsString()
  endpoint: string;
}

@ApiTags('Push notifications')
@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get('public-key')
  @ApiOperation({ summary: 'VAPID public key the app subscribes with (null when push is not set up)' })
  publicKey() {
    return this.push.getPublicKey();
  }

  @Post('subscribe')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save this device so it can receive notifications' })
  subscribe(@CurrentUser() user: any, @Body() dto: SubscribeDto) {
    return this.push.subscribe(user.id, dto);
  }

  @Post('unsubscribe')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Stop notifications on this device' })
  unsubscribe(@CurrentUser() user: any, @Body() dto: UnsubscribeDto) {
    return this.push.unsubscribe(user.id, dto.endpoint);
  }
}
