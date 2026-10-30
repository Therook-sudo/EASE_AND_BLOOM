import { Controller, Post, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UploadsService } from './uploads.service';
import { GetPresignedUrlDto } from './dto/presigned-url.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Media & Uploads (Cloudflare R2)')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('presigned-url')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate a presigned direct upload URL for Cloudflare R2' })
  @ApiResponse({ status: 200, description: 'Presigned upload URL generated successfully' })
  async getPresignedUrl(@Body() dto: GetPresignedUrlDto) {
    return this.uploadsService.getPresignedUploadUrl(
      dto.filename,
      dto.contentType,
      dto.folder || 'posts',
    );
  }
}
