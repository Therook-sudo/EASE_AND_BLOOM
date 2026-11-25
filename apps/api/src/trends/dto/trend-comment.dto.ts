import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';

/** A comment on a trend can be words, a photo, or both. */
export class CreateTrendCommentDto {
  @ApiPropertyOptional({ example: 'This is exactly the sign I needed today.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  content?: string;

  @ApiPropertyOptional({ description: 'Parent comment id for a reply' })
  @IsOptional()
  @IsString()
  parentCommentId?: string;

  @ApiPropertyOptional({ description: 'Uploaded photo URL' })
  @IsOptional()
  @IsString()
  mediaUrl?: string;
}

export class UpdateTrendCommentDto {
  @ApiProperty({ example: 'A gentler version of my comment.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  content: string;
}
