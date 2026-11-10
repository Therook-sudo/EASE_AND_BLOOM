import { IsString, IsNotEmpty, MaxLength, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendMessageDto {
  @ApiProperty({
    description: 'Warm, supportive message text',
    example: 'Hey love, thinking of you after your post today. Sending you a hug! 💛',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content: string;

  @ApiPropertyOptional({
    description: 'Deprecated and ignored: messages are text-only (kept so older app versions still send)',
  })
  @IsOptional()
  @IsString()
  mediaUrl?: string;
}
