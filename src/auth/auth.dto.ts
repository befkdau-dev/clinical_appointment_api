import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsHexadecimal,
  IsJWT,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { IsStrongPassword, normaliseEmail } from '../users/user.dto.js';

export class LoginDto {
  @ApiProperty()
  @normaliseEmail()
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(72)
  password!: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsJWT()
  refreshToken!: string;
}

export class ForgotPasswordDto {
  @ApiProperty()
  @normaliseEmail()
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'The code from the email' })
  @IsHexadecimal()
  @Length(64, 64)
  token!: string;

  @ApiProperty()
  @IsStrongPassword()
  newPassword!: string;
}
