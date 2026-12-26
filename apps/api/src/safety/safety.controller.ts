import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { createReportSchema, type CreateReportInput } from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DAY, LimitPerUser } from '../limits/user-limit.guard';
import { AdminGuard } from './admin.guard';
import { BlocksService } from './blocks.service';
import { ReportsService } from './reports.service';

@Controller()
@UseGuards(AuthGuard)
export class SafetyController {
  constructor(
    private readonly blocks: BlocksService,
    private readonly reports: ReportsService,
  ) {}

  @Post('reports')
  @HttpCode(204)
  @LimitPerUser(20, DAY)
  report(
    @CurrentUser() user: TokenUser,
    @Body(new ZodValidationPipe(createReportSchema)) body: CreateReportInput,
  ) {
    return this.reports.create(user.subject, body);
  }

  @Get('me/blocks')
  listBlocks(@CurrentUser() user: TokenUser) {
    return this.blocks.list(user.subject);
  }

  @Put('me/blocks/:id')
  @HttpCode(204)
  block(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) personId: string) {
    return this.blocks.add(user.subject, personId);
  }

  @Delete('me/blocks/:id')
  @HttpCode(204)
  unblock(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) personId: string) {
    return this.blocks.remove(user.subject, personId);
  }

  @Get('admin/reports')
  @UseGuards(AdminGuard)
  listReports() {
    return this.reports.list();
  }

  @Post('admin/reports/:id/handled')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  markHandled(@Param('id', ParseUUIDPipe) id: string) {
    return this.reports.markHandled(id);
  }
}
