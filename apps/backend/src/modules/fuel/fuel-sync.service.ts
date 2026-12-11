import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { FuelType } from '@chula/shared-types';
import { PrismaService } from '../../database/prisma.service';
import {
  FUEL_PRICE_SOURCE,
  selectFuelTypes,
  type FuelPriceSource,
} from './dgeg-fuel.source';
import { PriceAlertsService } from './favorites.service';

export interface FuelSyncResult {
  source: 'DGEG';
  startedAt: string;
  finishedAt: string;
  fuels: Partial<Record<FuelType, number>>;
  stationsUpserted: number;
  pricesInserted: number;
  pricesUnchanged: number;
  errors: string[];
}

/**
 * Ingestão FUEL-002: upsert idempotente de estações e preços.
 * Um preço novo só é inserido quando muda valor ou data da fonte; correr
 * duas vezes seguidas não duplica histórico. Paginação limitada por
 * configuração para respeitar a fonte (sem SLA publicado).
 */
@Injectable()
export class FuelSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FuelSyncService.name);
  private initialTimer: ReturnType<typeof setTimeout> | null = null;
  private intervalTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    // @Inject explícito: o script fuel:sync corre via tsx (sem metadados SWC).
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(FUEL_PRICE_SOURCE) private readonly source: FuelPriceSource,
    @Inject(PriceAlertsService) private readonly alerts: PriceAlertsService,
  ) {}

  onModuleInit(): void {
    // Job em-processo para demo/servidor único: em produção partilhada deve
    // correr por cron externo (1 instância) para não duplicar pedidos à DGEG.
    if (this.config.get<string>('NODE_ENV') === 'test') return;
    const minutes = this.config.get<number>('FUEL_SYNC_INTERVAL_MINUTES', 60);
    if (!minutes || minutes <= 0) return;
    const run = (): void => {
      void this.syncOnce().catch((error: unknown) => {
        this.logger.warn(`Sync agendado falhou: ${error instanceof Error ? error.message : 'erro desconhecido'}`);
      });
    };
    this.initialTimer = setTimeout(run, 15_000);
    this.initialTimer.unref?.();
    this.intervalTimer = setInterval(run, minutes * 60_000);
    this.intervalTimer.unref?.();
    this.logger.log(`Sync DGEG agendado a cada ${minutes} min (ambiente não-test)`);
  }

  onModuleDestroy(): void {
    if (this.initialTimer) clearTimeout(this.initialTimer);
    if (this.intervalTimer) clearInterval(this.intervalTimer);
  }

  async syncOnce(): Promise<FuelSyncResult> {
    const startedAt = new Date();
    const maxPages = this.config.get<number>('FUEL_SYNC_MAX_PAGES', 3);
    const pageSize = this.config.get<number>('FUEL_SYNC_PAGE_SIZE', 50);
    const result: FuelSyncResult = {
      source: 'DGEG',
      startedAt: startedAt.toISOString(),
      finishedAt: startedAt.toISOString(),
      fuels: {},
      stationsUpserted: 0,
      pricesInserted: 0,
      pricesUnchanged: 0,
      errors: [],
    };

    const fuelTypes = selectFuelTypes(await this.source.listFuelTypes());
    for (const [fuelType, entry] of Object.entries(fuelTypes) as [FuelType, { id: number }][]) {
      try {
        let page = 1;
        let inserted = 0;
        for (;;) {
          const { total, stations } = await this.source.searchStations({
            fuelId: entry.id,
            page,
            pageSize,
          });
          for (const station of stations) {
            const outcome = await this.upsertObservation(station, startedAt);
            result.stationsUpserted += 1;
            if (outcome === 'inserted') {
              result.pricesInserted += 1;
              inserted += 1;
            } else {
              result.pricesUnchanged += 1;
            }
          }
          const fetched = (page - 1) * pageSize + stations.length;
          if (stations.length === 0 || (total > 0 && fetched >= total)) break;
          if (maxPages > 0 && page >= maxPages) break;
          page += 1;
        }
        result.fuels[fuelType] = inserted;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'erro desconhecido';
        result.errors.push(`${fuelType}: ${message}`);
        this.logger.warn(`Sincronização DGEG falhou para ${fuelType}: ${message}`);
      }
    }

    result.finishedAt = new Date().toISOString();
    try {
      await this.alerts.evaluateAll(new Date(result.finishedAt));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'erro desconhecido';
      result.errors.push(`price_alerts: ${message}`);
    }
    this.logger.log(
      `Sync DGEG concluído: estações=${result.stationsUpserted} preçosNovos=${result.pricesInserted} inalterados=${result.pricesUnchanged} erros=${result.errors.length}`,
    );
    return result;
  }

  private async upsertObservation(
    station: Awaited<ReturnType<FuelPriceSource['searchStations']>>['stations'][number],
    fetchedAt: Date,
  ): Promise<'inserted' | 'unchanged'> {
    const saved = await this.prisma.fuelStation.upsert({
      where: { source_externalId: { source: 'DGEG', externalId: station.externalId } },
      create: {
        source: 'DGEG',
        externalId: station.externalId,
        name: station.name,
        brand: station.brand,
        address: station.address,
        municipality: station.municipality,
        district: station.district,
        latitude: station.latitude.toFixed(6),
        longitude: station.longitude.toFixed(6),
      },
      update: {
        name: station.name,
        brand: station.brand,
        address: station.address,
        municipality: station.municipality,
        district: station.district,
        latitude: station.latitude.toFixed(6),
        longitude: station.longitude.toFixed(6),
      },
      select: { id: true },
    });

    const latest = await this.prisma.fuelPrice.findFirst({
      where: { stationId: saved.id, fuelType: station.fuelType },
      orderBy: { fetchedAt: 'desc' },
      select: { pricePerLitre: true, sourceUpdatedAt: true },
    });

    const samePrice =
      latest !== null && Number(latest.pricePerLitre) === station.pricePerLitre;
    const sameSourceDate =
      (latest?.sourceUpdatedAt?.getTime() ?? null) ===
      (station.sourceUpdatedAt?.getTime() ?? null);
    if (samePrice && sameSourceDate) return 'unchanged';

    await this.prisma.fuelPrice.create({
      data: {
        stationId: saved.id,
        fuelType: station.fuelType,
        fuelLabel: station.fuelLabel,
        pricePerLitre: station.pricePerLitre.toFixed(3),
        source: 'DGEG',
        isDemo: false,
        sourceUpdatedAt: station.sourceUpdatedAt,
        fetchedAt,
      },
    });
    return 'inserted';
  }
}
