import { Body, Controller, Delete, HttpCode, Patch, Post, UseGuards } from '@nestjs/common';
import {
  addPhotoSchema,
  updateAccountSchema,
  type AddPhotoInput,
  type UpdateAccountInput,
} from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AccountService } from './account.service';
import { DeleteAccountService } from './delete-account.service';
import { HOUR, LimitPerUser } from '../limits/user-limit.guard';

@Controller('me')
@UseGuards(AuthGuard)
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly deletion: DeleteAccountService,
  ) {}

  @Patch()
  @HttpCode(204)
  @LimitPerUser(40, HOUR)
  update(
    @CurrentUser() user: TokenUser,
    @Body(new ZodValidationPipe(updateAccountSchema)) body: UpdateAccountInput,
  ) {
    return this.account.update(user.subject, body);
  }

  @Delete()
  @HttpCode(204)
  @LimitPerUser(5, HOUR)
  deleteAccount(@CurrentUser() user: TokenUser) {
    return this.deletion.delete(user.subject);
  }

  @Post('photo/upload-url')
  @LimitPerUser(20, HOUR)
  startPhoto(@CurrentUser() user: TokenUser) {
    return this.account.startPhoto(user.subject);
  }

  @Post('photo')
  @HttpCode(204)
  setPhoto(
    @CurrentUser() user: TokenUser,
    @Body(new ZodValidationPipe(addPhotoSchema)) body: AddPhotoInput,
  ) {
    return this.account.setPhoto(user.subject, body.photoId);
  }

  @Delete('photo')
  @HttpCode(204)
  removePhoto(@CurrentUser() user: TokenUser) {
    return this.account.removePhoto(user.subject);
  }
}
