import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { EmailProvider, type EmailMessage } from './email.provider';

@Injectable()
export class SmtpEmailProvider implements EmailProvider {
  private transporter?: Transporter;

  constructor(private readonly config: ConfigService) {}

  private getTransporter(): Transporter {
    if (!this.transporter) {
      const host = this.config.get<string>('SMTP_HOST');
      if (!host) {
        throw new Error('SMTP_HOST não configurado');
      }
      this.transporter = nodemailer.createTransport({
        host,
        port: this.config.get<number>('SMTP_PORT') ?? 1025,
        secure: false,
        // Mailpit local não exige autenticação; ambientes reais usam credenciais próprias.
        ignoreTLS: true,
      });
    }
    return this.transporter;
  }

  async send(message: EmailMessage): Promise<void> {
    await this.getTransporter().sendMail({
      from: this.config.get<string>('SMTP_FROM') ?? 'Chula Aí <no-reply@chula.local>',
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }
}
