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
    description: 'Optional image or media URL attached to message',
  })
  @IsOptional()
  @IsString()
  mediaUrl?: string;
}
