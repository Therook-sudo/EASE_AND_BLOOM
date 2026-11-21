import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendOutreachDto {
  @ApiProperty({
    example: 'Hey love, I read what you shared and just wanted to check in. You are not alone.',
    description: 'The warm check-in message that will be sent to the member as a direct message.',
  })
  @IsString()
  @Length(1, 2000, { message: 'The check-in message must be between 1 and 2000 characters.' })
  message: string;
}
