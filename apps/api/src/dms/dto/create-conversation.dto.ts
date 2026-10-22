import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateConversationDto {
  @ApiProperty({
    description: 'Target sister user ID to converse with',
    example: 'user-uuid-here',
  })
  @IsString()
  @IsNotEmpty()
  recipientId: string;
}
