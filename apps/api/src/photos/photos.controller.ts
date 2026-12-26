import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { addPhotoSchema, type AddPhotoInput } from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PhotosService } from './photos.service';
import { HOUR, LimitPerUser } from '../limits/user-limit.guard';

/** Photos are viewed through GET /tasks/:id. These routes change them. */
@Controller('tasks/:id/photos')
@UseGuards(AuthGuard)
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post('upload-url')
  @LimitPerUser(60, HOUR)
  startUpload(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) taskId: string) {
    return this.photos.startUpload(user.subject, taskId);
  }

  @Post()
  add(
    @CurrentUser() user: TokenUser,
    @Param('id', ParseUUIDPipe) taskId: string,
    @Body(new ZodValidationPipe(addPhotoSchema)) body: AddPhotoInput,
  ) {
    return this.photos.add(user.subject, taskId, body.photoId);
  }

  @Delete(':photoId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: TokenUser,
    @Param('id', ParseUUIDPipe) taskId: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ) {
    return this.photos.remove(user.subject, taskId, photoId);
  }
}
