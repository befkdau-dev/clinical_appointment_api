import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Matches, Max, Min } from 'class-validator';

const HALF_HOUR = /^([01]\d|2[0-3]):(00|30)$/;
const message = '$property must be HH:mm on the hour or half hour';

export class SlotDto {
  @ApiProperty({ example: 1, description: '0 = Sunday ... 6 = Saturday' })
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @ApiProperty({ example: '09:00' })
  @Matches(HALF_HOUR, { message })
  startTime!: string;

  @ApiProperty({ example: '12:00' })
  @Matches(HALF_HOUR, { message })
  endTime!: string;
}
