import { HttpStatus, Injectable } from '@nestjs/common';
import type { ConsumptionSample, ConsumptionSummary, Refuelling } from '@chula/shared-types';
import type {
  RefuellingCorrectionInput,
  RefuellingInput,
  RefuellingListQuery,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { litresFrom, round, toRefuelling } from './refuelling.mapper';

@Injectable()
export class RefuellingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vehicles: VehiclesService,
  ) {}

  async list(
    userId: string,
    vehicleId: string,
    query: RefuellingListQuery,
  ): Promise<Refuelling[]> {
    await this.vehicles.requireOwned(userId, vehicleId);
    const items = await this.prisma.refuelling.findMany({
      where: {
        vehicleId,
        ...(query.from || query.to
          ? {
              occurredAt: {
                ...(query.from ? { gte: query.from } : {}),
                ...(query.to ? { lte: query.to } : {}),
              },
            }
          : {}),
      },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take: query.limit,
    });
    return items.map(toRefuelling);
  }

  async create(userId: string, vehicleId: string, input: RefuellingInput): Promise<Refuelling> {
    const vehicle = await this.vehicles.requireOwned(userId, vehicleId);
    if (!vehicle.isActive) {
      throw new ApiException(
        'VEHICLE_INACTIVE',
        HttpStatus.CONFLICT,
        'Reative o veículo antes de registar abastecimentos.',
      );
    }

    const latest = await this.prisma.refuelling.findFirst({
      where: { vehicleId },
      orderBy: { occurredAt: 'desc' },
    });
    if (latest && input.occurredAt >= latest.occurredAt && input.odometerKm < latest.odometerKm) {
      throw new ApiException(
        'ODOMETER_DECREASE',
        HttpStatus.CONFLICT,
        `O odómetro não pode ser inferior ao último registo (${latest.odometerKm} km).`,
      );
    }

    const litres = litresFrom(input.totalCents, input.pricePerLitreEur);
    if (litres <= 0) {
      throw new ApiException(
        'INVALID_LITRES',
        HttpStatus.BAD_REQUEST,
        'O valor e o preço por litro não produzem uma quantidade válida.',
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const refuelling = await tx.refuelling.create({
        data: {
          vehicleId,
          occurredAt: input.occurredAt,
          stationText: input.stationText,
          fuelStationId: input.fuelStationId,
          fuelType: input.fuelType,
          totalCents: input.totalCents,
          pricePerLitreEur: String(input.pricePerLitreEur),
          litres: String(litres),
          odometerKm: input.odometerKm,
          isFullTank: input.isFullTank,
          sourceOfPrice: input.sourceOfPrice,
        },
      });
      if (input.odometerKm > vehicle.odometerKm) {
        await tx.vehicle.update({
          where: { id: vehicleId },
          data: { odometerKm: input.odometerKm },
        });
      }
      return refuelling;
    });
    return toRefuelling(created);
  }

  /** Correção auditada: guarda o estado anterior e o motivo (Volume VI). */
  async correct(userId: string, refuellingId: string, input: RefuellingCorrectionInput): Promise<Refuelling> {
    const existing = await this.prisma.refuelling.findFirst({
      where: { id: refuellingId, vehicle: { ownerId: userId } },
      include: { vehicle: true },
    });
    if (!existing) {
      throw new ApiException(
        'REFUELLING_NOT_FOUND',
        HttpStatus.NOT_FOUND,
        'Abastecimento não encontrado.',
      );
    }

    const totalCents = input.totalCents ?? existing.totalCents;
    const pricePerLitreEur =
      input.pricePerLitreEur === undefined
        ? Number(existing.pricePerLitreEur)
        : input.pricePerLitreEur;
    const litres = litresFrom(totalCents, pricePerLitreEur);

    const previous = {
      occurredAt: existing.occurredAt.toISOString(),
      stationText: existing.stationText,
      fuelType: existing.fuelType,
      totalCents: existing.totalCents,
      pricePerLitreEur: Number(existing.pricePerLitreEur),
      litres: Number(existing.litres),
      odometerKm: existing.odometerKm,
      isFullTank: existing.isFullTank,
      sourceOfPrice: existing.sourceOfPrice,
    };

    const updated = await this.prisma.$transaction(async (tx) => {
      const refuelling = await tx.refuelling.update({
        where: { id: refuellingId },
        data: {
          ...(input.occurredAt !== undefined ? { occurredAt: input.occurredAt } : {}),
          ...(input.stationText !== undefined ? { stationText: input.stationText } : {}),
          ...(input.fuelType !== undefined ? { fuelType: input.fuelType } : {}),
          totalCents,
          pricePerLitreEur: String(pricePerLitreEur),
          litres: String(litres),
          ...(input.odometerKm !== undefined ? { odometerKm: input.odometerKm } : {}),
          ...(input.isFullTank !== undefined ? { isFullTank: input.isFullTank } : {}),
          ...(input.sourceOfPrice !== undefined ? { sourceOfPrice: input.sourceOfPrice } : {}),
        },
      });
      await tx.refuellingCorrection.create({
        data: {
          refuellingId,
          actorId: userId,
          reason: input.reason,
          previous,
        },
      });
      if (refuelling.odometerKm > existing.vehicle.odometerKm) {
        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: { odometerKm: refuelling.odometerKm },
        });
      }
      return refuelling;
    });
    return toRefuelling(updated);
  }

  async listCorrections(userId: string, refuellingId: string) {
    const existing = await this.prisma.refuelling.findFirst({
      where: { id: refuellingId, vehicle: { ownerId: userId } },
      select: { id: true },
    });
    if (!existing) {
      throw new ApiException(
        'REFUELLING_NOT_FOUND',
        HttpStatus.NOT_FOUND,
        'Abastecimento não encontrado.',
      );
    }
    return this.prisma.refuellingCorrection.findMany({
      where: { refuellingId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, reason: true, previous: true, createdAt: true },
    });
  }

  /**
   * Consumo full-to-full: cada amostra exige dois depósitos completos
   * consecutivos; soma os litros intermédios (incluindo o segundo) e divide
   * pela distância entre odómetros. Sem pares completos não se inventa valor:
   * devolve `insufficientData` e, se existir, o consumo declarado.
   */
  async consumption(
    userId: string,
    vehicleId: string,
    range: { from?: Date; to?: Date },
  ): Promise<ConsumptionSummary> {
    const vehicle = await this.vehicles.requireOwned(userId, vehicleId);
    const entries = await this.prisma.refuelling.findMany({
      where: { vehicleId },
      orderBy: [{ odometerKm: 'asc' }, { occurredAt: 'asc' }],
    });

    const samples: ConsumptionSample[] = [];
    let previousFullIndex: number | null = null;
    for (let index = 0; index < entries.length; index += 1) {
      const current = entries[index];
      if (!current?.isFullTank) continue;
      if (previousFullIndex === null) {
        previousFullIndex = index;
        continue;
      }
      const previous = entries[previousFullIndex];
      const previousIndex = previousFullIndex;
      if (!previous) {
        previousFullIndex = index;
        continue;
      }

      const distanceKm = current.odometerKm - previous.odometerKm;
      if (distanceKm <= 0) {
        previousFullIndex = index;
        continue;
      }

      const between = entries.slice(previousIndex + 1, index + 1);
      const litres = between.reduce((sum, entry) => sum + Number(entry.litres), 0);
      if (litres <= 0) {
        previousFullIndex = index;
        continue;
      }
      if (range.from && current.occurredAt < range.from) {
        previousFullIndex = index;
        continue;
      }
      if (range.to && current.occurredAt > range.to) {
        previousFullIndex = index;
        continue;
      }

      samples.push({
        fromRefuellingId: previous.id,
        toRefuellingId: current.id,
        fromOdometerKm: previous.odometerKm,
        toOdometerKm: current.odometerKm,
        distanceKm,
        litres: round(litres, 3),
        costCents: between.reduce((sum, entry) => sum + entry.totalCents, 0),
        l100: round((litres / distanceKm) * 100, 2),
        endedAt: current.occurredAt.toISOString(),
      });
      previousFullIndex = index;
    }

    const totalLitres = round(
      samples.reduce((sum, sample) => sum + sample.litres, 0),
      3,
    );
    const totalDistanceKm = samples.reduce((sum, sample) => sum + sample.distanceKm, 0);
    const totalCostCents = samples.reduce((sum, sample) => sum + sample.costCents, 0);
    const average =
      totalDistanceKm > 0 ? round((totalLitres / totalDistanceKm) * 100, 2) : null;
    const declared =
      vehicle.consumptionL100Declared === null
        ? null
        : Number(vehicle.consumptionL100Declared);

    return {
      vehicleId,
      computed: {
        averageL100: average,
        sampleCount: samples.length,
        totalLitres,
        totalDistanceKm,
        totalCostCents,
        costPerKmCents:
          totalDistanceKm > 0 ? round(totalCostCents / totalDistanceKm, 2) : null,
      },
      declaredL100: declared,
      effective: {
        l100: average ?? declared,
        source: samples.length > 0 ? 'computed' : declared === null ? 'insufficient' : 'declared',
      },
      insufficientData: samples.length === 0,
      samples: samples.sort((a, b) => (a.endedAt < b.endedAt ? 1 : -1)),
    };
  }
}
