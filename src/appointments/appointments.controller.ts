import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import * as decorators from '../common/decorators.js';
import { Role } from '../common/enums.js';
import { BookDto, ListAppointmentsDto } from './appointment.dto.js';
import { AppointmentsService } from './appointments.service.js';

@ApiTags('appointments')
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Post()
  @decorators.Roles(Role.PATIENT)
  book(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Body() dto: BookDto,
  ) {
    return this.appointments.book(user.id, dto);
  }

  /** Patients see their own, doctors their schedule, admins everything. */
  @Get()
  list(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Query() query: ListAppointmentsDto,
  ) {
    return this.appointments.list(user, query);
  }

  @Get(':id')
  view(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.appointments.view(user, id);
  }

  @Patch(':id/confirm')
  @decorators.Roles(Role.DOCTOR)
  confirm(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.appointments.transition(user, id, 'confirm');
  }

  @Patch(':id/complete')
  @decorators.Roles(Role.DOCTOR)
  complete(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.appointments.transition(user, id, 'complete');
  }

  @Patch(':id/cancel')
  @decorators.Roles(Role.PATIENT, Role.DOCTOR)
  cancel(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.appointments.transition(user, id, 'cancel');
  }
}
