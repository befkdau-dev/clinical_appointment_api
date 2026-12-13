import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { FILE_BODY, uploadOne } from '../common/files.js';
import { authLimit } from '../common/throttle.js';
import * as decorators from '../common/decorators.js';
import { Role } from '../common/enums.js';
import { toUserView } from './user.model.js';
import {
  ChangePasswordDto,
  CreateDoctorDto,
  ListUsersDto,
  UpdateMeDto,
} from './user.dto.js';
import { MAX_PHOTO_BYTES, UsersService } from './users.service.js';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  async me(@decorators.CurrentUser() user: decorators.AuthUser) {
    return toUserView(await this.users.findOne(user.id));
  }

  @Patch('me')
  updateMe(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Body() dto: UpdateMeDto,
  ) {
    return this.users.updateMe(user.id, dto);
  }

  @Post('me/password')
  @Throttle(authLimit)
  changePassword(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.users.changePassword(
      user.id,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Post('me/photo')
  @UseInterceptors(uploadOne(MAX_PHOTO_BYTES))
  @ApiConsumes('multipart/form-data')
  @ApiBody(FILE_BODY)
  setPhoto(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.users.setPhoto(user.id, file);
  }

  @Delete('me/photo')
  removePhoto(@decorators.CurrentUser() user: decorators.AuthUser) {
    return this.users.removePhoto(user.id);
  }

  @Get(':id/photo')
  photo(
    @decorators.CurrentUser() user: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.users.photo(user, id);
  }

  @Get()
  @decorators.Roles(Role.ADMIN)
  list(@Query() query: ListUsersDto) {
    return this.users.list(query);
  }

  @Post('doctors')
  @decorators.Roles(Role.ADMIN)
  createDoctor(@Body() dto: CreateDoctorDto) {
    return this.users.createDoctor(dto);
  }

  @Patch(':id/deactivate')
  @decorators.Roles(Role.ADMIN)
  deactivate(
    @decorators.CurrentUser() admin: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.users.setActive(admin.id, id, false);
  }

  @Patch(':id/activate')
  @decorators.Roles(Role.ADMIN)
  activate(
    @decorators.CurrentUser() admin: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.users.setActive(admin.id, id, true);
  }

  @Delete(':id')
  @decorators.Roles(Role.ADMIN)
  remove(
    @decorators.CurrentUser() admin: decorators.AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.users.remove(admin.id, id);
  }
}
