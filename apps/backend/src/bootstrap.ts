import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { JsonLogger } from './common/json-logger';
import { requestIdMiddleware } from './common/request-id.middleware';
import { RequestLoggingInterceptor } from './common/request-logging.interceptor';

export interface BootstrapOptions {
  corsOrigins?: string[];
}

/**
 * Configuração comum a main.ts e aos testes e2e, para não haver deriva entre
 * ambiente real e testes (prefixo, erros, requestId, CORS, helmet).
 */
export function configureApp(app: INestApplication, options: BootstrapOptions = {}): JsonLogger {
  const config = app.get(ConfigService);
  const logger = new JsonLogger();
  const origins = options.corsOrigins ?? parseOrigins(config.get<string>('CORS_ORIGINS'));

  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(requestIdMiddleware);
  app.enableCors({
    origin: origins.length > 0 ? origins : false,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
    exposedHeaders: ['x-request-id'],
    credentials: false,
    maxAge: 600,
  });
  app.useLogger(logger);
  app.useGlobalFilters(new ApiExceptionFilter(logger));
  app.useGlobalInterceptors(new RequestLoggingInterceptor(logger));
  app.enableShutdownHooks();
  return logger;
}

function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
