import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Matches,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCommunityDto {
  @ApiPropertyOptional({
    example: 'Sisters in STEM',
    maxLength: 60,
    description: 'Community name (a readable slug is generated from it).',
  })
  @IsString()
  @MinLength(3, { message: 'Community name must be at least 3 characters' })
  @MaxLength(60)
  name: string;

  @ApiPropertyOptional({
    example: 'A corner for women in science and tech to swap notes and wins.',
    maxLength: 280,
  })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  description?: string;

  @ApiPropertyOptional({
    example:
      'Be kind. No medical misinformation. No solicitation. What is shared here stays here.',
    maxLength: 2000,
    description: 'House rules every member agrees to when joining.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  guidelines?: string;

  @ApiPropertyOptional({ example: '🔬', maxLength: 8 })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  iconEmoji?: string;
}
