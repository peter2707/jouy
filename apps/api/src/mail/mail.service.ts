import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
  unsubscribeUrl: string;
}

/** Sends emails through any SMTP service. Without SMTP_HOST nothing is sent, and Jouy still works. */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport = connect();

  get isOn(): boolean {
    return this.transport !== null;
  }

  /** Never throws: a lost email must not break anything else. */
  async send({ unsubscribeUrl, ...mail }: Mail): Promise<void> {
    try {
      await this.transport?.sendMail({
        ...mail,
        from: { name: 'Jouy', address: process.env.SMTP_FROM ?? '' },
        // Lets email apps show their own "unsubscribe" button.
        headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
      });
    } catch (error) {
      this.logger.error('Could not send an email', error); // without the address, which is personal
    }
  }
}

function connect(): Transporter | null {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_STARTTLS } = process.env;
  if (!SMTP_HOST) {
    return null;
  }
  return createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT ?? 587),
    // Refuses to send a password without encryption, unless it is switched off for a local mailbox.
    requireTLS: SMTP_STARTTLS !== 'false',
    ignoreTLS: SMTP_STARTTLS === 'false',
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
  });
}
