import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TREND_CATEGORY_KEYS } from '../trend-categories';

export class CreateTrendDto {
  @ApiPropertyOptional({ description: 'Stable URL key; generated from the title when omitted' })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiProperty({ enum: TREND_CATEGORY_KEYS })
  @IsIn(TREND_CATEGORY_KEYS)
  category: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  title: string;

  @ApiProperty({ description: 'A short, warm write-up in the Ease & Bloom voice' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  summary: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageCredit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageCreditUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sourceName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sourceUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  sourcePublishedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  publishedAt?: string;

  @ApiPropertyOptional({ enum: ['published', 'hidden'] })
  @IsOptional()
  @IsIn(['published', 'hidden'])
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
}

export class UpdateTrendDto {
  @ApiPropertyOptional({ enum: TREND_CATEGORY_KEYS })
  @IsOptional()
  @IsIn(TREND_CATEGORY_KEYS)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  summary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageCredit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageCreditUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sourceName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sourceUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  sourcePublishedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  publishedAt?: string;

  @ApiPropertyOptional({ enum: ['published', 'hidden'] })
  @IsOptional()
  @IsIn(['published', 'hidden'])
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
}
