import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import type { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { JsonLogger } from './json-logger';
import type { RequestWithId } from './request-id.middleware';

/** Log de acesso sem query string/body (evita PII) e com requestId. */
@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: JsonLogger) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();
    const path = (request.originalUrl ?? request.url ?? '').split('?')[0];

    return next.handle().pipe(
      finalize(() => {
        this.logger.log('Pedido HTTP', 'HTTP', {
          requestId: request.requestId,
          method: request.method,
          path,
          status: response.statusCode,
          durationMs: Date.now() - startedAt,
        });
      }),
    );
  }
}
