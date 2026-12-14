import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import * as decorators from '../common/decorators.js';
import { Role } from '../common/enums.js';
import { UpdateDoctorProfileDto } from '../users/user.dto.js';
import { ListDoctorsDto, UpcomingDto } from './doctors.dto.js';
import { DoctorsService } from './doctors.service.js';

@ApiTags('doctors')
@Controller('doctors')
export class DoctorsController {
  constructor(private readonly doctors: DoctorsService) {}

  @Get()
  list(@Query() query: ListDoctorsDto) {
    return this.doctors.list(query);
  }

  // "me" routes must be declared before ":id".
  @Get('me/profile')
  @decorators.Roles(Role.DOCTOR)
  myProfile(@decorators.CurrentUser() user: decorators.AuthUser) {
    return this.doctors.myProfile(user.id);
  }

  @Patch('me/profile')
  @decorators.Roles(Role.DOCTOR)
  updateMyProfile(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Body() dto: UpdateDoctorProfileDto,
  ) {
    return this.doctors.update(this.doctors.getByUserId(user.id).id, dto);
  }

  @Get(':id')
  view(@Param('id', ParseUUIDPipe) id: string, @Query() { days }: UpcomingDto) {
    return this.doctors.viewWithTimes(id, days);
  }

  @Patch(':id')
  @decorators.Roles(Role.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDoctorProfileDto,
  ) {
    return this.doctors.update(id, dto);
  }
}
