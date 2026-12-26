import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { DatabaseModule } from './database/database.module';
import { LimitsModule } from './limits/limits.module';
import { AccountModule } from './account/account.module';
import { AuthModule } from './auth/auth.module';
import { TasksModule } from './tasks/tasks.module';
import { OffersModule } from './offers/offers.module';
import { MessagesModule } from './messages/messages.module';
import { ReviewsModule } from './reviews/reviews.module';
import { MailModule } from './mail/mail.module';
import { SafetyModule } from './safety/safety.module';
import { WorkersModule } from './workers/workers.module';

@Module({
  imports: [
    DatabaseModule,
    LimitsModule,
    AuthModule,
    TasksModule,
    OffersModule,
    MessagesModule,
    ReviewsModule,
    WorkersModule,
    AccountModule,
    SafetyModule,
    MailModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
