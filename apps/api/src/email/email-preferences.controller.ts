import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { EmailPreferencesService } from './email-preferences.service';
import {
  UnsubscribeDto,
  UpdateEmailPreferencesDto,
} from './dto/update-email-preferences.dto';

/**
 * Public, token-based email choices. The token in the link is the only key:
 * no sign-in is needed, so she can manage email from any device or email app.
 */
@ApiTags('Email preferences')
@Controller('email-preferences')
export class EmailPreferencesController {
  constructor(private readonly preferences: EmailPreferencesService) {}

  @Get(':token')
  @ApiOperation({ summary: "A member's saved email choices, from the link in her email" })
  async get(@Param('token') token: string) {
    return this.preferences.getByToken(token);
  }

  @Patch(':token')
  @ApiOperation({ summary: 'Save email choices from the link in her email (no sign-in needed)' })
  async update(@Param('token') token: string, @Body() dto: UpdateEmailPreferencesDto) {
    return this.preferences.updateByToken(token, dto);
  }

  @Post(':token/unsubscribe')
  @ApiOperation({ summary: 'One-click unsubscribe from an optional email' })
  async unsubscribe(@Param('token') token: string, @Body() dto: UnsubscribeDto) {
    return this.preferences.unsubscribeByToken(token, dto.list);
  }
}
