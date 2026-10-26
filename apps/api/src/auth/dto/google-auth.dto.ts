import { IsNotEmpty, IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GoogleAuthDto {
  @ApiProperty({ description: 'Google ID token (JWT) or access token' })
  @IsString()
  @IsNotEmpty()
  credential: string;

  @ApiProperty({ description: 'Optional user profile details from frontend', required: false })
  @IsOptional()
  profile?: {
    displayName?: string;
    avatarUrl?: string;
  };
}
