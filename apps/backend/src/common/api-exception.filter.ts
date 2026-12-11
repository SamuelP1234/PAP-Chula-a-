import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { ApiException } from './api-exception';
import { JsonLogger } from './json-logger';
import type { RequestWithId } from './request-id.middleware';

const STATUS_CODES: Record<number, { code: string; message: string }> = {
  400: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.' },
  401: { code: 'UNAUTHENTICATED', message: 'Sessão inválida ou expirada.' },
  403: { code: 'FORBIDDEN', message: 'Não tem permissão para esta ação.' },
  404: { code: 'NOT_FOUND', message: 'Recurso não encontrado.' },
  409: { code: 'CONFLICT', message: 'A operação entra em conflito com o estado atual.' },
  429: { code: 'RATE_LIMITED', message: 'Demasiadas tentativas. Tente novamente mais tarde.' },
  503: { code: 'SERVICE_UNAVAILABLE', message: 'Serviço temporariamente indisponível.' },
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: JsonLogger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();
    const requestId = request.requestId ?? 'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Erro interno. Tente novamente.';
    let details: Record<string, unknown> | undefined;

    if (exception instanceof ApiException) {
      status = exception.getStatus();
      code = exception.code;
      message = exception.message;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const mapped = STATUS_CODES[status];
      code = mapped?.code ?? 'HTTP_ERROR';
      message = mapped?.message ?? exception.message;
    }

    if (status >= 500) {
      const stack = exception instanceof Error ? (exception.stack ?? exception.message) : String(exception);
      this.logger.error('Erro não tratado na API', 'ApiExceptionFilter', stack, {
        requestId,
        status,
        errorName: exception instanceof Error ? exception.name : typeof exception,
        errorCode:
          typeof exception === 'object' && exception !== null && 'code' in exception
            ? String((exception as { code: unknown }).code)
            : undefined,
        errorMessage: exception instanceof Error ? exception.message : undefined,
      });
    }

    response.status(status).json({
      code,
      message,
      requestId,
      ...(details ? { details } : {}),
    });
  }
}
