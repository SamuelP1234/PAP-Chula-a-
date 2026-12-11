import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailProvider, type EmailMessage } from '../notifications/email/email.provider';

/**
 * Templates transacionais mínimos PT/EN. Links usam APP_PUBLIC_URL e token opaco.
 * Não incluir dados pessoais desnecessários no corpo.
 */
@Injectable()
export class AuthEmailService {
  constructor(
    private readonly email: EmailProvider,
    private readonly config: ConfigService,
  ) {}

  async sendVerification(to: string, token: string): Promise<void> {
    const link = `${this.config.get<string>('APP_PUBLIC_URL')}/verify-email?token=${encodeURIComponent(token)}`;
    await this.send({
      to,
      subject: 'Chula Aí — confirme o seu e-mail / verify your email',
      text: [
        'Confirme o seu e-mail para ativar todas as funcionalidades da Chula Aí:',
        link,
        '',
        'Verify your email to unlock all Chula Aí features:',
        link,
        '',
        'Se não criou esta conta, ignore esta mensagem.',
        'If you did not create this account, ignore this message.',
      ].join('\n'),
    });
  }

  async sendPasswordReset(to: string, token: string): Promise<void> {
    const link = `${this.config.get<string>('APP_PUBLIC_URL')}/reset-password?token=${encodeURIComponent(token)}`;
    await this.send({
      to,
      subject: 'Chula Aí — redefinir palavra-passe / reset password',
      text: [
        'Recebemos um pedido para redefinir a sua palavra-passe (válido por 30 minutos):',
        link,
        '',
        'We received a request to reset your password (valid for 30 minutes):',
        link,
        '',
        'Se não fez este pedido, ignore esta mensagem. A sua palavra-passe atual mantém-se.',
        'If you did not request this, ignore this message. Your current password remains valid.',
      ].join('\n'),
    });
  }

  async sendExistingAccountNotice(to: string): Promise<void> {
    await this.send({
      to,
      subject: 'Chula Aí — tentativa de registo / registration attempt',
      text: [
        'Já existe uma conta com este e-mail. Se foi você, inicie sessão ou recupere a palavra-passe.',
        '',
        'An account with this email already exists. If this was you, sign in or reset your password.',
      ].join('\n'),
    });
  }

  private async send(message: EmailMessage): Promise<void> {
    // O adaptador pode falhar (SMTP em baixo); quem chama decide se reenvia.
    await this.email.send(message);
  }
}
