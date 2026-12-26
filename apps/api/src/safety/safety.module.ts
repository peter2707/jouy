import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BlocksService } from './blocks.service';
import { ReportsService } from './reports.service';
import { SafetyController } from './safety.controller';

@Module({
  imports: [AuthModule],
  controllers: [SafetyController],
  providers: [BlocksService, ReportsService],
  exports: [BlocksService],
})
export class SafetyModule {}
