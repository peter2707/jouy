import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Language } from '@jouy/shared';
import { PrismaService } from '../database/prisma.service';
import { MailService } from './mail.service';
import { writeNewsEmail, type NewsKind } from './news-email';
import { taskUrl, unsubscribeUrl } from './unsubscribe-link';

const CHECK_EVERY_MS = 60_000;
const MAX_AT_ONCE = 50;

interface News {
  taskId: string;
  userId: string;
  kind: NewsKind;
  at: Date;
  title: string;
  email: string;
  language: Language;
}

/**
 * Emails people about news they haven't seen in Jouy after two minutes. It looks in the database
 * every minute instead of remembering what to send, so a restart loses nothing. One email per person
 * and task, until they look.
 *
 * It needs a copy of the API that is always running. On Azure that means at least one replica.
 */
@Injectable()
export class NewsMailer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NewsMailer.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  onModuleInit() {
    if (!this.mail.isOn) {
      return;
    }
    if (!process.env.EMAIL_SECRET) {
      this.logger.error('Set EMAIL_SECRET to send emails about news');
      return;
    }
    this.timer = setInterval(() => {
      this.sendDue().catch((error: unknown) =>
        this.logger.error('Could not check for news', error),
      );
    }, CHECK_EVERY_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async sendDue(): Promise<void> {
    for (const news of await this.findDue()) {
      if (await this.claim(news)) {
        const { taskId, userId, kind, language, title, email } = news;
        const url = taskUrl(taskId, kind === 'offer' ? '' : '#messages');
        const stop = unsubscribeUrl(userId);
        await this.mail.send({
          to: email,
          unsubscribeUrl: stop,
          ...writeNewsEmail({ kind, language, title, url, unsubscribeUrl: stop }),
        });
      }
    }
  }

  /** Older than two minutes, so people who are in Jouy right now see it there first. */
  private findDue(): Promise<News[]> {
    return this.prisma.$queryRaw<News[]>`
      WITH news AS (
        SELECT t.id AS task_id, o.worker_id AS user_id, 'accepted' AS kind, 1 AS importance,
               t.updated_at AS at
        FROM tasks t JOIN offers o ON o.task_id = t.id AND o.status = 'accepted'
        WHERE t.status = 'assigned'
          AND NOT EXISTS (SELECT 1 FROM task_seen s
                          WHERE s.task_id = t.id AND s.user_id = o.worker_id)
        UNION ALL
        SELECT t.id, CASE WHEN m.sender_id = t.poster_id THEN o.worker_id ELSE t.poster_id END,
               'message', 2, m.created_at
        FROM messages m
        JOIN tasks t ON t.id = m.task_id
        JOIN offers o ON o.task_id = t.id AND o.status = 'accepted'
        UNION ALL
        SELECT t.id, t.poster_id, 'offer', 3, o.created_at
        FROM tasks t JOIN offers o ON o.task_id = t.id AND o.status = 'pending'
        WHERE t.status = 'open'
      )
      SELECT DISTINCT ON (n.task_id, n.user_id)
             n.task_id AS "taskId", n.user_id AS "userId", n.kind, n.at, t.title, u.email,
             u.language::text
      FROM news n
      JOIN tasks t ON t.id = n.task_id
      JOIN users u ON u.id = n.user_id AND u.email_updates
      LEFT JOIN task_seen s ON s.task_id = n.task_id AND s.user_id = n.user_id
      LEFT JOIN task_emails e ON e.task_id = n.task_id AND e.user_id = n.user_id
      WHERE n.at BETWEEN clock_timestamp() - interval '1 day'
                     AND clock_timestamp() - interval '2 minutes'
        AND n.at > coalesce(s.seen_at, '-infinity')
        -- Nothing new to say if they were emailed and haven't looked since.
        AND (e.sent_at IS NULL OR e.sent_at < s.seen_at)
      ORDER BY n.task_id, n.user_id, n.importance, n.at DESC
      LIMIT ${MAX_AT_ONCE}`;
  }

  /** Writes down that it is being sent, first. If two copies of the API try, only one gets true. */
  private async claim({ taskId, userId }: News): Promise<boolean> {
    const written = await this.prisma.$executeRaw`
      INSERT INTO task_emails (task_id, user_id, sent_at)
      VALUES (${taskId}::uuid, ${userId}::uuid, clock_timestamp())
      ON CONFLICT (task_id, user_id) DO UPDATE SET sent_at = EXCLUDED.sent_at
      WHERE task_emails.sent_at < (SELECT s.seen_at FROM task_seen s
                                   WHERE s.task_id = EXCLUDED.task_id
                                     AND s.user_id = EXCLUDED.user_id)`;
    return written > 0;
  }
}
