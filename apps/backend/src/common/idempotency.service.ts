import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { ApiException } from './api-exception';

export interface IdempotentResult<T> {
  status: number;
  body: T;
  replayed: boolean;
}

/**
 * Idempotência (Volume VII): aceitar reserva e declarar/confirmar pagamento
 * exigem `Idempotency-Key`. Repetir a mesma chave+payload devolve a resposta
 * guardada; mesma chave com payload diferente é conflito (409).
 * Nota MVP: a gravação da chave acontece após a ação; uma falha entre ambas
 * pode repetir a ação — risco aceite e registado para endurecimento futuro.
 */
@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  requireKey(key: string | undefined): string {
    if (!key || key.trim().length < 8 || key.length > 128) {
      throw new ApiException(
        'IDEMPOTENCY_KEY_REQUIRED',
        HttpStatus.BAD_REQUEST,
        'Envie um cabeçalho Idempotency-Key (8–128 caracteres) para esta operação.',
      );
    }
    return key.trim();
  }

  async execute<T>(
    actorId: string,
    endpoint: string,
    key: string,
    payload: unknown,
    handler: () => Promise<{ status: number; body: T }>,
  ): Promise<IdempotentResult<T>> {
    const requestHash = createHash('sha256')
      .update(JSON.stringify(payload ?? {}))
      .digest('hex');

    const existing = await this.prisma.idempotencyKey.findUnique({
      where: { actorId_endpoint_key: { actorId, endpoint, key } },
    });
    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new ApiException(
          'IDEMPOTENCY_CONFLICT',
          HttpStatus.CONFLICT,
          'Esta Idempotency-Key já foi usada com um payload diferente.',
        );
      }
      return {
        status: existing.responseCode,
        body: existing.responseBody as T,
        replayed: true,
      };
    }

    const result = await handler();
    await this.prisma.idempotencyKey.create({
      data: {
        actorId,
        endpoint,
        key,
        requestHash,
        responseCode: result.status,
        responseBody: JSON.parse(JSON.stringify(result.body ?? {})) as never,
      },
    });
    return { ...result, replayed: false };
  }
}
