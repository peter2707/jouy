import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SafetyModule } from '../safety/safety.module';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';

/** Messages between a task's poster and its accepted worker. */
@Module({
  imports: [AuthModule, SafetyModule],
  controllers: [MessagesController],
  providers: [MessagesService],
})
export class MessagesModule {}
