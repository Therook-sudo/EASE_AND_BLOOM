import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** Same rules as sign-up */
function StrongPassword() {
  return (target: object, key: string) => {
    IsString()(target, key);
    MinLength(8, { message: 'Password must be at least 8 characters long' })(target, key);
    MaxLength(128, { message: 'Password is too long' })(target, key);
    Matches(/[a-z]/, { message: 'Password must contain at least one lowercase letter' })(target, key);
    Matches(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })(target, key);
    Matches(/[0-9]/, { message: 'Password must contain at least one number' })(target, key);
    Matches(/[^A-Za-z0-9\s]/, { message: 'Password must contain at least one special character (e.g. ! @ # $)' })(target, key);
  };
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'sarah@example.com' })
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @MaxLength(254)
  email: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'The secret from the emailed link' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token: string;

  @ApiProperty({ example: 'NewSisterhood2026!' })
  @StrongPassword()
  newPassword: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Enter your current password' })
  @MaxLength(128)
  currentPassword: string;

  @ApiProperty({ example: 'NewSisterhood2026!' })
  @StrongPassword()
  newPassword: string;
}
