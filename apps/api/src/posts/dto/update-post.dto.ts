import { IsString, IsOptional, IsArray, MaxLength, IsNotEmpty, Matches } from 'class-validator';
import { SAFE_MEDIA_URL, SAFE_MEDIA_URL_MESSAGE } from '../../common/safe-media-url';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Author-only edit. Anonymity and the post's place in a community stay fixed,
 * so an edit can never reveal who wrote an anonymous post.
 */
export class UpdatePostDto {
  @ApiPropertyOptional({ example: 'A gentler version of what I wrote yesterday…' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Post content cannot be empty.' })
  @MaxLength(2000, { message: 'Content cannot exceed 2000 characters.' })
  content?: string;

  @ApiPropertyOptional({ example: 'GRIEF' })
  @IsOptional()
  @IsString()
  contentWarning?: string;

  @ApiPropertyOptional({ example: ['https://example.com/photo.jpg'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Matches(SAFE_MEDIA_URL, { each: true, message: SAFE_MEDIA_URL_MESSAGE })
  mediaUrls?: string[];
}
