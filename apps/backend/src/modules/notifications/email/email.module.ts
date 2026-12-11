import { Global, Module } from '@nestjs/common';
import { EmailProvider } from './email.provider';
import { SmtpEmailProvider } from './smtp-email.provider';

@Global()
@Module({
  providers: [{ provide: EmailProvider, useClass: SmtpEmailProvider }],
  exports: [EmailProvider],
})
export class EmailModule {}
