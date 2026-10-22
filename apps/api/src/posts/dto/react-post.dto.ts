import { IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ReactPostDto {
  @ApiProperty({
    description: 'Type of supportive reaction',
    enum: ['like', 'hug_support', 'bookmark'],
    example: 'hug_support',
  })
  @IsIn(['like', 'hug_support', 'bookmark'])
  reactionType: 'like' | 'hug_support' | 'bookmark';
}
