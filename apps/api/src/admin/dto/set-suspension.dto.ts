import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SetSuspensionDto {
  @ApiProperty({ example: true, description: 'true to suspend the account, false to restore it' })
  @IsBoolean()
  suspended: boolean;

  @ApiPropertyOptional({ example: 'Repeated harassment after a warning.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
