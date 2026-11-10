import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeleteAccountDto {
  @ApiProperty({ required: false, description: 'Current password (accounts with a password)' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;

  @ApiProperty({ required: false, description: 'The word DELETE (accounts that sign in with Google)' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  confirmation?: string;
}
