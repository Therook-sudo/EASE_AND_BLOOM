import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsArray, ValidateNested, ArrayMinSize, MaxLength, IsInt, Min, Max, Matches } from 'class-validator';
import { SAFE_MEDIA_URL, SAFE_MEDIA_URL_MESSAGE } from '../../common/safe-media-url';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePollOptionDto {
  @ApiProperty({ example: 'Guided Meditation' })
  @IsString()
  @IsNotEmpty()
  text: string;
}

export class CreatePollDto {
  @ApiProperty({ example: 'What helps you unwind after an overwhelming day?' })
  @IsString()
  @IsNotEmpty()
  question: string;

  @ApiProperty({ example: ['Guided Meditation', 'Warm Bath', 'Walking in Nature', 'Journaling'] })
  @IsArray()
  @ArrayMinSize(2, { message: 'A poll must have at least 2 options.' })
  @IsString({ each: true })
  options: string[];

  @ApiPropertyOptional({
    example: 24,
    description: 'How long the poll stays open, in hours (1 hour to 5 days). Defaults to 24.',
  })
  @IsOptional()
  @IsInt({ message: 'Poll length must be a whole number of hours.' })
  @Min(1, { message: 'A poll must stay open for at least 1 hour.' })
  @Max(120, { message: 'A poll can stay open for at most 5 days.' })
  durationHours?: number;
}

export class CreatePostDto {
  @ApiProperty({ example: 'Today I finally embraced listening to my body during my cycle...' })
  @IsString()
  @IsNotEmpty({ message: 'Post content cannot be empty.' })
  @MaxLength(2000, { message: 'Content cannot exceed 2000 characters.' })
  content: string;

  @ApiPropertyOptional({ example: false, description: 'Toggle anonymous posting' })
  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean;

  @ApiPropertyOptional({ example: 'GRIEF', description: 'Content Warning tag e.g. GRIEF, PREGNANCY_LOSS, EATING_DISORDERS, TRAUMA' })
  @IsOptional()
  @IsString()
  contentWarning?: string;

  @ApiPropertyOptional({ example: ['MentalHealth', 'SelfCare'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ example: ['Wellness'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tagNames?: string[];

  @ApiPropertyOptional({ example: 'Wellness' })
  @IsOptional()
  @IsString()
  topic?: string;

  @ApiPropertyOptional({ example: 2, description: "Set when written from the challenge's Write my post button" })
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

  @ApiPropertyOptional({ example: ['https://images.unsplash.com/photo-1506126613408-eca07ce68773'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Matches(SAFE_MEDIA_URL, { each: true, message: SAFE_MEDIA_URL_MESSAGE })
  mediaUrls?: string[];

  @ApiPropertyOptional({
    description: 'Post into one of your communities. Ignored if you are not a member.',
  })
  @IsOptional()
  @IsString()
  communityId?: string;

  @ApiPropertyOptional({ type: CreatePollDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CreatePollDto)
  poll?: CreatePollDto;
}
