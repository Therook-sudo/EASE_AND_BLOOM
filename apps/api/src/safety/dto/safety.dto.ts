import { IsIn, IsOptional, IsString, MaxLength, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export const REPORT_TARGETS = ['post', 'comment', 'user', 'message'] as const;
export const REPORT_REASONS = ['scam', 'harassment', 'hate', 'health_misinfo', 'sexual', 'self_harm', 'other'] as const;
export const REPORT_ACTIONS = ['dismiss', 'remove', 'suspend', 'ban_website'] as const;

export class CreateReportDto {
  @ApiProperty({ enum: REPORT_TARGETS })
  @IsIn(REPORT_TARGETS as unknown as string[])
  targetType: (typeof REPORT_TARGETS)[number];

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  targetId: string;

  @ApiProperty({ enum: REPORT_REASONS })
  @IsIn(REPORT_REASONS as unknown as string[], { message: 'Please choose a reason.' })
  reason: (typeof REPORT_REASONS)[number];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  details?: string;
}

export class BlockDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ResolveReportDto {
  @ApiProperty({ enum: REPORT_ACTIONS })
  @IsIn(REPORT_ACTIONS as unknown as string[])
  action: (typeof REPORT_ACTIONS)[number];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class BanWebsiteDto {
  @ApiProperty({ example: 'scam-site.xyz' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(253)
  domain: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
