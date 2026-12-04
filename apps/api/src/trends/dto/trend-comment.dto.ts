import { Type } from 'class-transformer';
import {
  IsInt,
  Min,
  Max,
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

  @ApiPropertyOptional({ example: 6, description: "Set when she started from the challenge page's button today" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(25)
  challengeDay?: number;

  /** Which part of a three-part challenge day its button was for (1-3) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  challengePart?: number;
}

export class UpdateTrendCommentDto {
  @ApiProperty({ example: 'A gentler version of my comment.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  content: string;
}
