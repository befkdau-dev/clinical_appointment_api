import { Injectable, Logger } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private readonly transport?: Transporter;

  constructor() {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } =
      process.env;
    if (SMTP_HOST) {
      this.transport = createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT ?? 587),
        secure: SMTP_SECURE === 'true',
        auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      });
    }
  }
  async send(to: string, subject: string, text: string): Promise<void> {
    if (!this.transport) {
      this.logger.log(
        `(not sent, no SMTP_HOST) To: ${to} | ${subject}\n${text}`,
      );
      return;
    }
    try {
      await this.transport.sendMail({
        from: process.env.MAIL_FROM ?? 'Clinic <no-reply@clinic.test>',
        to,
        subject,
        text,
      });
    } catch (err) {
      this.logger.error(
        `Could not send "${subject}": ${(err as Error).message}`,
      );
    }
  }
}
