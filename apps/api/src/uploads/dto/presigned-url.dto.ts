import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GetPresignedUrlDto {
  @ApiProperty({ example: 'photo.jpg', description: 'Original filename' })
  @IsString()
  @IsNotEmpty()
  filename: string;

  @ApiProperty({ example: 'image/jpeg', description: 'MIME type of the asset' })
  @IsString()
  @IsNotEmpty()
  contentType: string;

  @ApiPropertyOptional({ example: 'posts', description: 'Folder in bucket: posts, audio, avatars, or books' })
  @IsOptional()
  @IsString()
  folder?: string;
}
