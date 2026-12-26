import { Module } from '@nestjs/common';
import { MailService } from './mail.service';
import { NewsMailer } from './news-mailer.service';
import { UnsubscribeController } from './unsubscribe.controller';

@Module({
  controllers: [UnsubscribeController],
  providers: [MailService, NewsMailer],
})
export class MailModule {}
