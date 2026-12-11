import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { FuelType } from '@chula/shared-types';
import type { Favorite, FavoritesList, PriceAlert } from '@chula/shared-types';
import type {
  FavoriteCreateInput,
  PriceAlertCreateInput,
  PriceAlertUpdateInput,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RidesService } from '../rides/rides.service';
import { FuelStationsService } from './fuel-stations.service';

const ALERT_THROTTLE_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class FavoritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stations: FuelStationsService,
    private readonly rides: RidesService,
  ) {}

  async add(userId: string, input: FavoriteCreateInput): Promise<Favorite> {
    if (input.targetKind === 'station') {
      await this.stations.getById(input.targetId);
    } else {
      await this.rides.getById(userId, input.targetId);
    }
    await this.prisma.favorite.upsert({
      where: {
        userId_targetKind_targetId: {
          userId,
          targetKind: input.targetKind,
          targetId: input.targetId,
        },
      },
      create: { userId, targetKind: input.targetKind, targetId: input.targetId },
      update: {},
    });
    const row = await this.prisma.favorite.findUniqueOrThrow({
      where: {
        userId_targetKind_targetId: { userId, targetKind: input.targetKind, targetId: input.targetId },
      },
    });
    return { targetKind: row.targetKind, targetId: row.targetId, createdAt: row.createdAt.toISOString() };
  }

  async remove(userId: string, targetKind: FavoriteCreateInput['targetKind'], targetId: string): Promise<void> {
    await this.prisma.favorite.deleteMany({ where: { userId, targetKind, targetId } });
  }

  async list(userId: string): Promise<FavoritesList> {
    const favorites = await this.prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    const stationIds = favorites.filter((item) => item.targetKind === 'station').map((item) => item.targetId);
    const rideIds = favorites.filter((item) => item.targetKind === 'ride').map((item) => item.targetId);
    const [stationSummaries, rideSummaries] = await Promise.all([
      Promise.allSettled(stationIds.map((id) => this.stations.getById(id))),
      Promise.allSettled(rideIds.map((id) => this.rides.getById(userId, id))),
    ]);
    return {
      stations: fulfilled(stationSummaries),
      rides: fulfilled(rideSummaries),
    };
  }
}

@Injectable()
export class PriceAlertsService {
  private readonly logger = new Logger(PriceAlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stations: FuelStationsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(userId: string, input: PriceAlertCreateInput): Promise<PriceAlert> {
    await this.stations.getById(input.stationId);
    const row = await this.prisma.priceAlert.upsert({
      where: {
        userId_stationId_fuelType: {
          userId,
          stationId: input.stationId,
          fuelType: input.fuelType,
        },
      },
      create: {
        userId,
        stationId: input.stationId,
        fuelType: input.fuelType,
        thresholdPerLitre: input.thresholdPerLitre.toFixed(3),
        active: true,
      },
      update: { thresholdPerLitre: input.thresholdPerLitre.toFixed(3), active: true },
    });
    return this.toView(row);
  }

  async list(userId: string): Promise<PriceAlert[]> {
    const rows = await this.prisma.priceAlert.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(rows.map((row) => this.toView(row)));
  }

  async update(userId: string, alertId: string, input: PriceAlertUpdateInput): Promise<PriceAlert> {
    const existing = await this.requireOwned(userId, alertId);
    const updated = await this.prisma.priceAlert.update({
      where: { id: existing.id },
      data: {
        ...(input.active !== undefined ? { active: input.active } : {}),
        ...(input.thresholdPerLitre !== undefined
          ? { thresholdPerLitre: input.thresholdPerLitre.toFixed(3) }
          : {}),
      },
    });
    return this.toView(updated);
  }

  async remove(userId: string, alertId: string): Promise<void> {
    const existing = await this.requireOwned(userId, alertId);
    await this.prisma.priceAlert.delete({ where: { id: existing.id } });
  }

  /**
   * Chamado no fim de cada sincronização: preço real mais recente ≤ limiar
   * dispara notificação, no máximo 1 por alerta/24h. DEMO nunca dispara
   * alerta apresentado como real (a notificação diz DEMO explicitamente).
   */
  async evaluateAll(now = new Date()): Promise<number> {
    const alerts = await this.prisma.priceAlert.findMany({
      where: { active: true },
      include: { station: { select: { name: true } } },
    });
    let notified = 0;
    for (const alert of alerts) {
      if (alert.lastNotifiedAt && now.getTime() - alert.lastNotifiedAt.getTime() < ALERT_THROTTLE_MS) {
        continue;
      }
      const latest = await this.prisma.fuelPrice.findFirst({
        where: { stationId: alert.stationId, fuelType: alert.fuelType },
        orderBy: { fetchedAt: 'desc' },
        select: { pricePerLitre: true, isDemo: true },
      });
      if (!latest || Number(latest.pricePerLitre) > Number(alert.thresholdPerLitre)) continue;
      await this.notifications.create(this.prisma, {
        userId: alert.userId,
        kind: 'price_alert',
        title: latest.isDemo ? 'Preço DEMO abaixo do limiar' : 'Preço abaixo do limiar',
        body: `${alert.station.name}: ${alert.fuelType} a ${Number(latest.pricePerLitre).toFixed(3)} €/L (limiar ${Number(alert.thresholdPerLitre).toFixed(3)} €/L).`,
        entityKind: 'station',
        entityId: alert.stationId,
      });
      await this.prisma.priceAlert.update({
        where: { id: alert.id },
        data: { lastNotifiedAt: now },
      });
      notified += 1;
    }
    if (notified > 0) this.logger.log(`Alertas de preço notificados: ${notified}`);
    return notified;
  }

  private async requireOwned(userId: string, alertId: string) {
    const alert = await this.prisma.priceAlert.findFirst({
      where: { id: alertId, userId },
      select: { id: true },
    });
    if (!alert) {
      throw new ApiException('PRICE_ALERT_NOT_FOUND', HttpStatus.NOT_FOUND, 'Alerta não encontrado.');
    }
    return alert;
  }

  private async toView(row: {
    id: string;
    stationId: string;
    fuelType: FuelType;
    thresholdPerLitre: { toString(): string };
    active: boolean;
    lastNotifiedAt: Date | null;
    createdAt: Date;
  }): Promise<PriceAlert> {
    const station = await this.prisma.fuelStation.findUnique({
      where: { id: row.stationId },
      select: { name: true },
    });
    const latest = await this.prisma.fuelPrice.findFirst({
      where: { stationId: row.stationId, fuelType: row.fuelType },
      orderBy: { fetchedAt: 'desc' },
      select: { pricePerLitre: true },
    });
    return {
      id: row.id,
      stationId: row.stationId,
      stationName: station?.name ?? 'Posto',
      fuelType: row.fuelType,
      thresholdPerLitre: Number(row.thresholdPerLitre),
      currentPricePerLitre: latest ? Number(latest.pricePerLitre) : null,
      active: row.active,
      lastNotifiedAt: row.lastNotifiedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}

function fulfilled<T>(results: PromiseSettledResult<T>[]): T[] {
  return results
    .filter((result): result is PromiseFulfilledResult<T> => result.status === 'fulfilled')
    .map((result) => result.value);
}
