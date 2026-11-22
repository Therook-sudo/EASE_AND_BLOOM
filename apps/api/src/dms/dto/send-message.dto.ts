import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * A warm message can be text, a photo, or a photo with a caption. At least one
 * of `content` or `mediaUrl` must be present (checked in the service).
 */
export class SendMessageDto {
  @ApiPropertyOptional({
    description: 'Warm, supportive message text (optional when sending a photo)',
    example: 'Hey love, thinking of you after your post today. Sending you a hug!',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  content?: string;

  @ApiPropertyOptional({
    description: 'Uploaded photo URL (from POST /uploads/presigned-url)',
    example: 'https://cdn.example.com/messages/photo.jpg',
  })
  @IsOptional()
  @IsString()
  mediaUrl?: string;
}
