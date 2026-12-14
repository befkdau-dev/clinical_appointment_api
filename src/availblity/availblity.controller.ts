import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import * as decorators from '../common/decorators.js';
import { Role } from '../common/enums.js';
import { SlotDto } from './availablity.dto.js';
import { AvailabilityService } from './availblity.service.js';

@ApiTags('availability')
@decorators.Roles(Role.DOCTOR)
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get()
  list(@decorators.CurrentUser() user: decorators.AuthUser) {
    return this.availability.list(user.id);
  }

  @Post()
  create(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Body() dto: SlotDto,
  ) {
    return this.availability.create(user.id, dto);
  }

  @Put(':id')
  update(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SlotDto,
  ) {
    return this.availability.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.availability.remove(user.id, id);
  }
}
