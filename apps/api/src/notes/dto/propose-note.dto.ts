import { IsNotEmpty, IsString, IsUrl, MaxLength, IsEnum } from 'class-validator';
import { NoteClassification } from '@prisma/client';

export class ProposeNoteDto {
  @IsNotEmpty()
  @IsString()
  postId: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  summary: string;

  @IsNotEmpty()
  @IsUrl({}, { message: 'Source must be a valid HTTP or HTTPS URL' })
  sourceUrl: string;

  @IsNotEmpty()
  @IsEnum(NoteClassification)
  classification: NoteClassification;
}
