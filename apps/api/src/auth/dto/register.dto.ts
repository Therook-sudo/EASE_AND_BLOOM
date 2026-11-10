import { IsEmail, IsNotEmpty, IsString, MinLength, Matches, Equals } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'sarah@example.com' })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  email: string;

  @ApiProperty({ example: 'Sisterhood2026!' })
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @Matches(/[a-z]/, { message: 'Password must contain at least one lowercase letter' })
  @Matches(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })
  @Matches(/[0-9]/, { message: 'Password must contain at least one number' })
  @Matches(/[^A-Za-z0-9\s]/, { message: 'Password must contain at least one special character (e.g. ! @ # $)' })
  password: string;

  @ApiProperty({ example: 'Sarah Johnson' })
  @IsString()
  @IsNotEmpty({ message: 'Display name is required' })
  displayName: string;

  @ApiProperty({ example: 'sarah_j' })
  @IsString()
  @IsNotEmpty({ message: 'Username handle is required' })
  @Matches(/^[a-zA-Z0-9_]+$/, { message: 'Username can only contain letters, numbers, and underscores' })
  username: string;

  @ApiProperty({ example: true, description: 'Ticked: 18 or older and agrees to the Terms and Privacy Policy' })
  @Equals(true, { message: 'Please confirm you are 18 or older and agree to the Terms of Service and Privacy Policy.' })
  acceptedTerms: boolean;

  @ApiProperty({ example: true, description: 'Ticked: consents to sensitive data and transfers outside Nigeria' })
  @Equals(true, { message: 'Please agree to how we store the health details you share.' })
  acceptedDataConsent: boolean;
}
