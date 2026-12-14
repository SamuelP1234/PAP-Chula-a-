import { HttpStatus, Injectable } from '@nestjs/common';
import type { FuelPrice as PrismaFuelPrice, FuelStation as PrismaFuelStation } from '@prisma/client';
import type {
  FuelPriceView,
  FuelStationListResponse,
  FuelStationSummary,
  PriceFreshness,
} from '@chula/shared-types';
import type {
  FuelStationPricesQuery,
  FuelStationSearch,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';

export const FUEL_ATTRIBUTION = 'Fonte: DGEG — Preços dos Combustíveis';

/** Preço buscado há menos de 26 h é "atual"; depois disso, "antigo" (stale). */
const FRESH_WINDOW_MS = 26 * 60 * 60 * 1000;

@Injectable()
export class FuelStationsService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: FuelStationSearch): Promise<FuelStationListResponse> {
    const offset = parseCursor(query.cursor);
    const sortByDistance = query.sort === 'distance' || (query.sort === undefined && query.lat !== undefined);

    const where: Record<string, unknown> = {};
    if (query.brand) where.brand = { equals: query.brand, mode: 'insensitive' };
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { brand: { contains: query.q, mode: 'insensitive' } },
        { municipality: { contains: query.q, mode: 'insensitive' } },
        { district: { contains: query.q, mode: 'insensitive' } },
        { address: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    if (query.fuel) {
      where.prices = { some: { fuelType: query.fuel } };
    }

    let stationIds: string[] | null = null;
    let distances = new Map<string, number>();
    if (query.lat !== undefined && query.lng !== undefined) {
      const rows = await this.prisma.$queryRaw<Array<{ id: string; distance_m: number }>>`
        SELECT id, ST_Distance(
          location,
          ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}), 4326)::geography
        ) AS distance_m
        FROM fuel_stations
        WHERE ST_DWithin(
          location,
          ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}), 4326)::geography,
          ${query.radiusKm * 1000}
        )
      `;
      stationIds = rows.map((row) => row.id);
      distances = new Map(rows.map((row) => [row.id, row.distance_m / 1000]));
      if (stationIds.length === 0) {
        return { data: [], nextCursor: null, attribution: FUEL_ATTRIBUTION };
      }
      where.id = { in: stationIds };
    }

    // Ordenação por preço exige o preço mais recente do combustível pedido.
    let priceOrder = new Map<string, number>();
    if (!sortByDistance && query.fuel) {
      const latest = await this.latestPrices({
        stationIds: stationIds ?? undefined,
        fuelType: query.fuel,
      });
      priceOrder = new Map(latest.map((price) => [price.stationId, Number(price.pricePerLitre)]));
      if (stationIds === null && priceOrder.size === 0) {
        return { data: [], nextCursor: null, attribution: FUEL_ATTRIBUTION };
      }
      if (stationIds === null) where.id = { in: [...priceOrder.keys()] };
    }

    const stations = await this.prisma.fuelStation.findMany({
      where,
      orderBy: sortByDistance ? { name: 'asc' } : { id: 'asc' },
    });

    const visibleIds = stations.map((station) => station.id);
    const prices = await this.latestPrices({
      stationIds: visibleIds,
      fuelType: query.fuel,
    });
    const pricesByStation = groupPrices(prices);

    let ordered = stations;
    if (sortByDistance) {
      ordered = [...stations].sort((a, b) => distanceOf(distances, a.id) - distanceOf(distances, b.id));
    } else if (query.fuel) {
      ordered = [...stations].sort(
        (a, b) => (priceOrder.get(a.id) ?? Number.POSITIVE_INFINITY) - (priceOrder.get(b.id) ?? Number.POSITIVE_INFINITY),
      );
    }

    const page = ordered.slice(offset, offset + query.limit);
    const nextOffset = offset + page.length;
    return {
      data: page.map((station) =>
        toStationSummary(station, pricesByStation.get(station.id) ?? [], distances.get(station.id) ?? null),
      ),
      nextCursor: nextOffset < ordered.length ? String(nextOffset) : null,
      attribution: FUEL_ATTRIBUTION,
    };
  }

  async getById(id: string): Promise<FuelStationSummary> {
    const station = await this.prisma.fuelStation.findUnique({ where: { id } });
    if (!station) {
      throw new ApiException('FUEL_STATION_NOT_FOUND', HttpStatus.NOT_FOUND, 'Posto não encontrado.');
    }
    const prices = await this.latestPrices({ stationIds: [id] });
    return toStationSummary(station, prices, null);
  }

  async getPrices(id: string, query: FuelStationPricesQuery): Promise<FuelPriceView[]> {
    const station = await this.prisma.fuelStation.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!station) {
      throw new ApiException('FUEL_STATION_NOT_FOUND', HttpStatus.NOT_FOUND, 'Posto não encontrado.');
    }
    const prices = await this.latestPrices({ stationIds: [id], fuelType: query.fuel });
    return prices.map(toPriceView);
  }

  /** Último preço por estação/combustível (DISTINCT ON, ordenação estável). */
  private async latestPrices(input: {
    stationIds?: string[];
    fuelType?: FuelStationSearch['fuel'];
  }): Promise<PrismaFuelPrice[]> {
    const stationIds = input.stationIds ?? [];
    // Sem restrição de estações, lê o DISTINCT ON para todos os combustíveis pedidos.
    if (stationIds.length === 0 && input.stationIds !== undefined) return [];
    // Aliases camelCase: o cliente cru devolve nomes de coluna da BD.
    const rows = await this.prisma.$queryRaw<PrismaFuelPrice[]>`
      SELECT DISTINCT ON (station_id, fuel_type)
        id,
        station_id AS "stationId",
        fuel_type AS "fuelType",
        fuel_label AS "fuelLabel",
        price_per_litre AS "pricePerLitre",
        source,
        is_demo AS "isDemo",
        source_updated_at AS "sourceUpdatedAt",
        fetched_at AS "fetchedAt",
        created_at AS "createdAt"
      FROM fuel_prices
      WHERE (${input.stationIds === undefined} OR station_id = ANY(${stationIds}::uuid[]))
        AND (${input.fuelType ?? null}::text IS NULL OR fuel_type::text = ${input.fuelType ?? null})
      ORDER BY station_id, fuel_type, fetched_at DESC, created_at DESC
    `;
    return rows;
  }
}

function parseCursor(cursor: string | undefined): number {
  if (!cursor) return 0;
  const value = Number.parseInt(cursor, 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function distanceOf(distances: Map<string, number>, id: string): number {
  return distances.get(id) ?? Number.POSITIVE_INFINITY;
}

function groupPrices(prices: PrismaFuelPrice[]): Map<string, PrismaFuelPrice[]> {
  const grouped = new Map<string, PrismaFuelPrice[]>();
  for (const price of prices) {
    const current = grouped.get(price.stationId) ?? [];
    current.push(price);
    grouped.set(price.stationId, current);
  }
  return grouped;
}

export function freshnessOf(price: PrismaFuelPrice, now = new Date()): PriceFreshness {
  if (price.isDemo || price.source === 'DEMO') return 'demo';
  const reference = price.sourceUpdatedAt ?? price.fetchedAt;
  if (!reference) return 'unknown';
  return now.getTime() - reference.getTime() <= FRESH_WINDOW_MS ? 'current' : 'stale';
}

export function toPriceView(price: PrismaFuelPrice): FuelPriceView {
  const now = new Date();
  const freshness = freshnessOf(price, now);
  return {
    fuelType: price.fuelType,
    fuelLabel: price.fuelLabel,
    pricePerLitre: Number(price.pricePerLitre),
    currency: 'EUR',
    source: price.source,
    isDemo: price.isDemo,
    fetchedAt: price.fetchedAt.toISOString(),
    sourceUpdatedAt: price.sourceUpdatedAt?.toISOString() ?? null,
    ageMinutes: Math.max(0, Math.floor((now.getTime() - price.fetchedAt.getTime()) / 60_000)),
    freshness,
  };
}

export function toStationSummary(
  station: PrismaFuelStation & { location?: unknown },
  prices: PrismaFuelPrice[],
  distanceKm: number | null,
): FuelStationSummary {
  return {
    id: station.id,
    source: station.source,
    externalId: station.externalId,
    name: station.name,
    brand: station.brand,
    address: station.address,
    municipality: station.municipality,
    district: station.district,
    latitude: Number(station.latitude),
    longitude: Number(station.longitude),
    distanceKm: distanceKm === null ? null : Math.round(distanceKm * 1000) / 1000,
    prices: prices.map(toPriceView).sort((a, b) => a.pricePerLitre - b.pricePerLitre),
  };
}
