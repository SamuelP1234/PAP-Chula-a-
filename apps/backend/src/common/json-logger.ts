import type { LoggerService, LogLevel } from '@nestjs/common';

type JsonLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Logger JSON sem PII: só recebe mensagens/contexto controlados pelo código.
 * Nunca passar bodies, e-mails, tokens ou palavras-passe para aqui.
 */
export class JsonLogger implements LoggerService {
  private write(level: JsonLevel, message: unknown, context?: string, extra?: Record<string, unknown>): void {
    const record = {
      ts: new Date().toISOString(),
      level,
      context: context ?? 'app',
      message: typeof message === 'string' ? message : safeString(message),
      ...extra,
    };
    const line = `${JSON.stringify(record)}\n`;
    if (level === 'error' || level === 'warn') {
      process.stderr.write(line);
    } else {
      process.stdout.write(line);
    }
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.write('info', message, this.contextOf(optionalParams), this.extraOf(optionalParams));
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    const stack = optionalParams.find((param) => typeof param === 'string' && param.includes('\n'));
    this.write('error', message, this.contextOf(optionalParams), {
      ...(process.env.NODE_ENV !== 'production' && typeof stack === 'string' ? { stack } : {}),
      ...this.extraOf(optionalParams),
    });
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.write('warn', message, this.contextOf(optionalParams), this.extraOf(optionalParams));
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.write('debug', message, this.contextOf(optionalParams), this.extraOf(optionalParams));
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.write('debug', message, this.contextOf(optionalParams), this.extraOf(optionalParams));
  }

  private contextOf(params: unknown[]): string | undefined {
    return typeof params[0] === 'string' ? params[0] : undefined;
  }

  private extraOf(params: unknown[]): Record<string, unknown> | undefined {
    return params.find(
      (param): param is Record<string, unknown> =>
        typeof param === 'object' && param !== null && !(param instanceof Error),
    );
  }

  setLogLevels?(_levels: LogLevel[]): void {
    // Níveis geridos pelo ambiente; método exigido pela interface LoggerService.
  }
}

function safeString(value: unknown): string {
  try {
    if (value instanceof Error) return value.message;
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
