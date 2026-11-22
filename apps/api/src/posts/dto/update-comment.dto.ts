import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** Author-only reply edit. */
export class UpdateCommentDto {
  @ApiProperty({ example: 'Sending you so much love and a gentle hug today.' })
  @IsString()
  @IsNotEmpty({ message: 'A reply cannot be empty.' })
  @MaxLength(1000)
  content: string;
}
