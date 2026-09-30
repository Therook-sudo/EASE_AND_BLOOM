import { IsNotEmpty, IsEnum, IsArray, IsString } from 'class-validator';
import { NoteRatingValue } from '@prisma/client';

export class RateNoteDto {
  @IsNotEmpty()
  @IsEnum(NoteRatingValue)
  rating: NoteRatingValue;

  @IsArray()
  @IsString({ each: true })
  reasons: string[];
}
