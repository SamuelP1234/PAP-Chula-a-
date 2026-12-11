export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Contrato do adaptador de e-mail (Vol. V/VII). Nenhum token vai para logs. */
export abstract class EmailProvider {
  abstract send(message: EmailMessage): Promise<void>;
}
