import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Role } from '@prisma/client';

export class SetRoleDto {
  @ApiProperty({ enum: Role, example: 'MODERATOR' })
  @IsEnum(Role, { message: 'Role must be MEMBER, MODERATOR, CRISIS_LEAD or SUPER_ADMIN.' })
  role: Role;
}
