import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { trim } from '../users/user.dto.js';

export class CreateNoteDto {
  @ApiProperty()
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content!: string;
}
