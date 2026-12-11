import { HttpStatus, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { RoadEvent as PrismaRoadEvent, RoadEventType } from '@prisma/client';
import type { RoadEvent } from '@chula/shared-types';
import type {
  RoadEventCreateInput,
  RoadEventFeedbackInput,
  RoadEventSearch,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';

/** TTL por tipo (DEC-025): trânsito 4h, acidente/corte 12h, restantes 24h. */
export const TTL_HOURS: Record<RoadEventType, number> = {
  HEAVY_TRAFFIC: 4,
  ACCIDENT: 12,
  CLOSURE: 12,
  OBSTRUCTION: 24,
  WORKS: 24,
  DANGER: 24,
};

export const RESOLVE_THRESHOLD = 3;
const DUPLICATE_RADIUS_M = 100;

@Injectable()
export class RoadEventsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RoadEventsService.name);
  private sweepTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.sweepTimer = setInterval(() => {
      void this.sweepExpired().catch((error: unknown) => {
        this.logger.warn(`Varredura de expiração falhou: ${error instanceof Error ? error.message : 'erro desconhecido'}`);
      });
    }, 5 * 60_000);
    this.sweepTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) clearInterval(this.sweepTimer);
  }

  async sweepExpired(): Promise<number> {
    const result = await this.prisma.roadEvent.updateMany({
      where: { status: 'ACTIVE', expiresAt: { lte: new Date() } },
      data: { status: 'EXPIRED' },
    });
    return result.count;
  }

  async create(userId: string, input: RoadEventCreateInput): Promise<RoadEvent> {
    await this.requireVerified(userId);

    const duplicate = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM road_events
      WHERE status = 'ACTIVE' AND type = ${input.type}::"RoadEventType"
        AND expires_at > NOW()
        AND ST_DWithin(
          location,
          ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography,
          ${DUPLICATE_RADIUS_M}
        )
      LIMIT 1
    `;
    const existing = duplicate[0];
    if (existing) {
      throw new ApiException(
        'PossibleDuplicate',
        HttpStatus.CONFLICT,
        'Já existe um alerta ativo deste tipo a menos de 100 m. Confirme-o em vez de criar outro.',
        { existingId: existing.id },
      );
    }

    const created = await this.prisma.roadEvent.create({
      data: {
        reporterId: userId,
        type: input.type,
        label: input.label,
        description: input.description,
        severity: input.severity,
        latitude: input.latitude.toFixed(6),
        longitude: input.longitude.toFixed(6),
        expiresAt: new Date(Date.now() + TTL_HOURS[input.type] * 3_600_000),
      },
    });
    return toRoadEvent(created, true);
  }

  async list(userId: string, query: RoadEventSearch): Promise<RoadEvent[]> {
    await this.expireDue();
    const where: Record<string, unknown> = {
      status: 'ACTIVE',
      expiresAt: { gt: new Date() },
      ...(query.type ? { type: query.type } : {}),
    };
    if (query.lat !== undefined && query.lng !== undefined) {
      const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM road_events
        WHERE status = 'ACTIVE' AND expires_at > NOW()
          AND ST_DWithin(
            location,
            ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}), 4326)::geography,
            ${query.radiusKm * 1000}
          )
      `;
      where.id = { in: rows.map((row) => row.id) };
      if (rows.length === 0) return [];
    } else if (
      query.minLat !== undefined &&
      query.maxLat !== undefined &&
      query.minLng !== undefined &&
      query.maxLng !== undefined
    ) {
      where.latitude = { gte: query.minLat.toFixed(6), lte: query.maxLat.toFixed(6) };
      where.longitude = { gte: query.minLng.toFixed(6), lte: query.maxLng.toFixed(6) };
    }

    const events = await this.prisma.roadEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: query.limit,
    });
    return events.map((event) => toRoadEvent(event, event.reporterId === userId));
  }

  async getById(userId: string, eventId: string, includeReporter = false): Promise<RoadEvent> {
    const event = await this.prisma.roadEvent.findUnique({ where: { id: eventId } });
    if (!event) throw eventNotFound();
    return toRoadEvent(event, includeReporter || event.reporterId === userId);
  }

  async feedback(userId: string, eventId: string, input: RoadEventFeedbackInput): Promise<RoadEvent> {
    await this.requireVerified(userId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM road_events WHERE id = ${eventId}::uuid FOR UPDATE`;
      const event = await tx.roadEvent.findUniqueOrThrow({ where: { id: eventId } });
      if (event.status !== 'ACTIVE' || event.expiresAt.getTime() <= Date.now()) {
        throw new ApiException('EVENT_NOT_ACTIVE', HttpStatus.CONFLICT, 'Este alerta já não está ativo.');
      }
      const isAuthor = event.reporterId === userId;
      if (input.kind === 'confirm' && isAuthor) {
        throw new ApiException('AUTHOR_CANNOT_CONFIRM', HttpStatus.FORBIDDEN, 'O autor não confirma o próprio alerta.');
      }
      try {
        await tx.roadEventFeedback.create({
          data: { eventId, userId, kind: input.kind },
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new ApiException('ALREADY_FEEDBACK', HttpStatus.CONFLICT, 'Já registou esta resposta.');
        }
        throw error;
      }

      const counts = await tx.roadEventFeedback.groupBy({
        by: ['kind'],
        where: { eventId },
        _count: true,
      });
      const confirmCount = counts.find((count) => count.kind === 'confirm')?._count ?? 0;
      const resolveCount = counts.find((count) => count.kind === 'resolve')?._count ?? 0;
      const shouldResolve =
        event.status === 'ACTIVE' &&
        ((input.kind === 'resolve' && isAuthor) || resolveCount >= RESOLVE_THRESHOLD);

      const updated = await tx.roadEvent.update({
        where: { id: eventId },
        data: {
          confirmCount,
          resolveCount,
          ...(shouldResolve ? { status: 'RESOLVED' as const, resolvedAt: new Date() } : {}),
        },
      });
      return toRoadEvent(updated, isAuthor);
    });
  }

  /** Moderação admin (Vol. XI): remove com motivo auditado pelo chamador. */
  async removeByAdmin(eventId: string): Promise<RoadEvent> {
    const event = await this.prisma.roadEvent.findUnique({ where: { id: eventId } });
    if (!event) throw eventNotFound();
    const updated = await this.prisma.roadEvent.update({
      where: { id: eventId },
      data: { status: 'REMOVED' },
    });
    return toRoadEvent(updated, true);
  }

  private async expireDue(): Promise<void> {
    await this.prisma.roadEvent.updateMany({
      where: { status: 'ACTIVE', expiresAt: { lte: new Date() } },
      data: { status: 'EXPIRED' },
    });
  }

  private async requireVerified(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { emailVerifiedAt: true },
    });
    if (!user?.emailVerifiedAt) {
      throw new ApiException('EMAIL_NOT_VERIFIED', HttpStatus.FORBIDDEN, 'Verifique o e-mail antes de reportar alertas.');
    }
  }
}

export function toRoadEvent(event: PrismaRoadEvent, includeReporter: boolean): RoadEvent {
  return {
    id: event.id,
    type: event.type,
    label: event.label,
    description: event.description,
    severity: event.severity,
    latitude: Number(event.latitude),
    longitude: Number(event.longitude),
    status: event.status,
    expiresAt: event.expiresAt.toISOString(),
    confirmCount: event.confirmCount,
    resolveCount: event.resolveCount,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
    ...(includeReporter ? { reporterId: event.reporterId } : {}),
  };
}

function eventNotFound(): ApiException {
  return new ApiException('ROAD_EVENT_NOT_FOUND', HttpStatus.NOT_FOUND, 'Alerta não encontrado.');
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === 'P2002'
  );
}
