import { IsNotEmpty, IsString, IsOptional, IsBoolean } from 'class-validator';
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

  @ApiProperty({ required: false, description: 'Needed to create a new account: 18+ and agrees to the Terms and Privacy Policy' })
  @IsOptional()
  @IsBoolean()
  acceptedTerms?: boolean;

  @ApiProperty({ required: false, description: 'Needed to create a new account: consents to sensitive data and transfers' })
  @IsOptional()
  @IsBoolean()
  acceptedDataConsent?: boolean;
}
