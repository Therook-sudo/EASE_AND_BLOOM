import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { MediaService } from './media.service';

const ID_WITH_EXT = /^([0-9a-f-]{36})(?:\.[a-z0-9]{1,5})?$/i;

@ApiTags('Media')
@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Get(':file')
  @ApiOperation({ summary: 'A stored photo or voice note (cached by the browser for a year)' })
  async serve(@Param('file') file: string, @Res() res: Response) {
    const match = file.match(ID_WITH_EXT);
    if (!match) throw new NotFoundException('File not found.');
    const stored = await this.media.get(match[1].toLowerCase());
    if (!stored) throw new NotFoundException('File not found.');

    res.setHeader('Content-Type', stored.mimeType);
    res.setHeader('Content-Length', String(stored.data.length));
    // Files never change once stored, so phones can keep them
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(stored.data);
  }
}
