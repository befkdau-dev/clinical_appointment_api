import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import * as decorators from '../common/decorators.js';
import { Role } from '../common/enums.js';
import { FILE_BODY, uploadOne } from '../common/files.js';
import { CreateNoteDto } from './notes.dto.js';
import { MAX_ATTACHMENT_BYTES, NotesService } from './notes.service.js';

/** Administrators are deliberately excluded from medical content. */
@ApiTags('medical notes')
@decorators.Roles(Role.PATIENT, Role.DOCTOR)
@Controller()
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Post('appointments/:id/notes')
  @decorators.Roles(Role.DOCTOR)
  create(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateNoteDto,
  ) {
    return this.notes.create(user, id, dto.content);
  }

  @Get('appointments/:id/notes')
  list(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notes.list(user, id);
  }

  @Post('notes/:id/attachment')
  @decorators.Roles(Role.DOCTOR)
  @UseInterceptors(uploadOne(MAX_ATTACHMENT_BYTES))
  @ApiConsumes('multipart/form-data')
  @ApiBody(FILE_BODY)
  attach(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.notes.attach(user, id, file);
  }

  @Get('notes/:id/attachment')
  download(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notes.download(user, id);
  }
}
