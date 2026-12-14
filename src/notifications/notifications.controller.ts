import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsBooleanString, IsOptional } from 'class-validator';
import * as decorators from '../common/decorators.js';
import { PaginationDto } from '../common/pagination.js';
import { NotificationsService } from './notifications.service.js';

class ListNotificationsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsBooleanString()
  unread?: string;
}

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Query() query: ListNotificationsDto,
  ) {
    return this.notifications.list(user.id, query, query.unread === 'true');
  }

  @Get('unread-count')
  unreadCount(@decorators.CurrentUser() user: decorators.AuthUser) {
    return this.notifications.unreadCount(user.id);
  }

  @Patch('read-all')
  markAllRead(@decorators.CurrentUser() user: decorators.AuthUser) {
    return this.notifications.markAllRead(user.id);
  }

  @Patch(':id/read')
  markRead(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notifications.markRead(user.id, id);
  }
}
