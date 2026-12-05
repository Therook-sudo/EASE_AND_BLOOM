import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Choices a member can change from Settings or from a link in her email. */
export class UpdateEmailPreferencesDto {
  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  emailCommunityActivity?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  emailWeeklyDigest?: boolean;
}

export class UnsubscribeDto {
  @ApiPropertyOptional({ enum: ['activity', 'digest'], example: 'digest' })
  @IsOptional()
  @IsIn(['activity', 'digest'])
  list?: 'activity' | 'digest';
}
