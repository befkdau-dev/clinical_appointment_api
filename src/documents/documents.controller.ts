import {
  Controller,
  Delete,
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
import { DocumentsService, MAX_DOCUMENT_BYTES } from './documents.service.js';

/** Administrators are deliberately excluded from medical content. */
@ApiTags('patient documents')
@decorators.Roles(Role.PATIENT, Role.DOCTOR)
@Controller()
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post('appointments/:id/documents')
  @decorators.Roles(Role.PATIENT)
  @UseInterceptors(uploadOne(MAX_DOCUMENT_BYTES))
  @ApiConsumes('multipart/form-data')
  @ApiBody(FILE_BODY)
  upload(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.documents.upload(user, id, file);
  }

  @Get('appointments/:id/documents')
  list(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documents.list(user, id);
  }

  @Get('documents/:id')
  download(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documents.download(user, id);
  }

  @Delete('documents/:id')
  @decorators.Roles(Role.PATIENT)
  remove(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documents.remove(user, id);
  }
}
