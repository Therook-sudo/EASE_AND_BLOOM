import { IsString, MaxLength, IsOptional, IsBoolean, Matches } from 'class-validator';
import { SAFE_MEDIA_URL, SAFE_MEDIA_URL_MESSAGE } from '../../common/safe-media-url';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCommentDto {
  @ApiProperty({
    description: 'Supportive comment or reply text',
    example: 'Sending you so much love and gentle healing today, sister. You are not alone in this.',
  })
  // May be empty when a photo is attached (checked in the service)
  @IsString()
  @MaxLength(1000)
  content: string;

  @ApiPropertyOptional({ description: 'An uploaded photo to go with the reply' })
  @IsOptional()
  @IsString()
  @Matches(SAFE_MEDIA_URL, { message: SAFE_MEDIA_URL_MESSAGE })
  mediaUrl?: string;

  @ApiPropertyOptional({
    description: 'Parent comment ID for nested replies',
  })
  @IsOptional()
  @IsString()
  parentCommentId?: string;

  @ApiPropertyOptional({
    description: 'Whether to post anonymously',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;
}
