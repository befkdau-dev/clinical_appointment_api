import { applyDecorators } from '@nestjs/common';
import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBooleanString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Role } from '../common/enums.js';
import { PaginationDto } from '../common/pagination.js';

export const trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
export const normaliseEmail = () =>
  Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const PASSWORD_MESSAGE =
  'password needs at least 8 characters with upper case, lower case and a digit';

/** Reused wherever a new password is set. */
export const IsStrongPassword = () =>
  applyDecorators(
    IsString(),
    MaxLength(72),
    Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE }),
  );

export class NewAccountDto {
  @ApiProperty({ example: 'jane@example.com' })
  @normaliseEmail()
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'Passw0rd!',
    description: '8-72 characters with upper case, lower case and a digit',
  })
  @IsStrongPassword()
  password!: string;

  @ApiProperty()
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName!: string;

  @ApiProperty()
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  lastName!: string;

  @ApiPropertyOptional({ example: '+254700000000' })
  @IsOptional()
  @Matches(/^\+?\d{7,15}$/, { message: 'phone must be 7-15 digits' })
  phone?: string;
}

export class DoctorFieldsDto {
  @ApiProperty({ example: 'Cardiology' })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  specialty!: string;

  @ApiProperty()
  @trim()
  @IsString()
  @MaxLength(2000)
  biography!: string;

  @ApiProperty({ example: 8 })
  @IsInt()
  @Min(0)
  @Max(70)
  yearsOfExperience!: number;

  @ApiProperty({ example: 2500 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  consultationFee!: number;
}

export class CreateDoctorDto extends IntersectionType(
  NewAccountDto,
  DoctorFieldsDto,
) {}

export class UpdateDoctorProfileDto extends PartialType(DoctorFieldsDto, {
  skipNullProperties: false,
}) {}

export class UpdateMeDto extends PartialType(
  OmitType(NewAccountDto, ['email', 'password'] as const),
  { skipNullProperties: false },
) {}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MaxLength(72)
  currentPassword!: string;

  @ApiProperty()
  @IsStrongPassword()
  newPassword!: string;
}

export class ListUsersDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Matches name or email' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsBooleanString()
  isActive?: string;
}
