import { HttpStatus, Injectable } from '@nestjs/common';
import type { Vehicle as PrismaVehicle } from '@prisma/client';
import type { Vehicle } from '@chula/shared-types';
import { formatPlate, type VehicleInput, type VehicleUpdateInput } from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { maskPlate, toVehicle } from './vehicle.mapper';

/** PROPOSTA MVP: limite operacional de 10 veículos ativos por conta (Volume VI). */
export const MAX_ACTIVE_VEHICLES = 10;

@Injectable()
export class VehiclesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, includeInactive: boolean): Promise<Vehicle[]> {
    const vehicles = await this.prisma.vehicle.findMany({
      where: { ownerId: userId, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
    });
    return vehicles.map(toVehicle);
  }

  async get(userId: string, vehicleId: string): Promise<Vehicle> {
    return toVehicle(await this.requireOwned(userId, vehicleId));
  }

  async create(userId: string, input: VehicleInput): Promise<Vehicle> {
    const activeCount = await this.prisma.vehicle.count({
      where: { ownerId: userId, isActive: true },
    });
    if (activeCount >= MAX_ACTIVE_VEHICLES) {
      throw new ApiException(
        'VEHICLE_LIMIT',
        HttpStatus.CONFLICT,
        `Limite de ${MAX_ACTIVE_VEHICLES} veículos ativos atingido.`,
      );
    }

    const plate = formatPlate(input.plate);
    const created = await this.prisma.$transaction(async (tx) => {
      if (input.isMain) {
        await tx.vehicle.updateMany({ where: { ownerId: userId }, data: { isMain: false } });
      }
      return tx.vehicle.create({
        data: {
          ownerId: userId,
          kind: input.kind,
          type: input.type,
          brand: input.brand,
          model: input.model,
          version: input.version,
          year: input.year,
          fuelType: input.fuelType,
          displacementCc: input.displacementCc,
          plate,
          plateMasked: maskPlate(plate),
          odometerKm: input.odometerKm ?? 0,
          consumptionL100Declared:
            input.consumptionL100Declared === undefined
              ? undefined
              : String(input.consumptionL100Declared),
          category: input.category,
          isMain: input.isMain,
        },
      });
    });
    return toVehicle(created);
  }

  async update(userId: string, vehicleId: string, input: VehicleUpdateInput): Promise<Vehicle> {
    const current = await this.requireOwned(userId, vehicleId);
    if (!current.isActive && input.isMain !== undefined) {
      throw new ApiException(
        'VEHICLE_INACTIVE',
        HttpStatus.CONFLICT,
        'Reative o veículo antes de o marcar como principal.',
      );
    }
    if (input.odometerKm !== undefined && input.odometerKm < current.odometerKm) {
      throw new ApiException(
        'ODOMETER_DECREASE',
        HttpStatus.CONFLICT,
        `O odómetro não pode descer abaixo de ${current.odometerKm} km.`,
      );
    }

    const plate = input.plate === undefined ? undefined : formatPlate(input.plate);
    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.isMain === true) {
        await tx.vehicle.updateMany({
          where: { ownerId: userId, id: { not: vehicleId } },
          data: { isMain: false },
        });
      }
      return tx.vehicle.update({
        where: { id: vehicleId },
        data: {
          ...(input.kind !== undefined ? { kind: input.kind } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.brand !== undefined ? { brand: input.brand } : {}),
          ...(input.model !== undefined ? { model: input.model } : {}),
          ...(input.version !== undefined ? { version: input.version } : {}),
          ...(input.year !== undefined ? { year: input.year } : {}),
          ...(input.fuelType !== undefined ? { fuelType: input.fuelType } : {}),
          ...(input.displacementCc !== undefined ? { displacementCc: input.displacementCc } : {}),
          ...(plate !== undefined ? { plate, plateMasked: maskPlate(plate) } : {}),
          ...(input.odometerKm !== undefined ? { odometerKm: input.odometerKm } : {}),
          ...(input.consumptionL100Declared !== undefined
            ? { consumptionL100Declared: String(input.consumptionL100Declared) }
            : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.isMain !== undefined ? { isMain: input.isMain } : {}),
        },
      });
    });
    return toVehicle(updated);
  }

  /** Eliminação lógica: preserva histórico e relações de abastecimentos/despesas. */
  async remove(userId: string, vehicleId: string): Promise<void> {
    await this.requireOwned(userId, vehicleId);
    await this.prisma.vehicle.update({
      where: { id: vehicleId },
      data: { isActive: false, isMain: false },
    });
  }

  async setMain(userId: string, vehicleId: string): Promise<Vehicle> {
    const vehicle = await this.requireOwned(userId, vehicleId);
    if (!vehicle.isActive) {
      throw new ApiException(
        'VEHICLE_INACTIVE',
        HttpStatus.CONFLICT,
        'Reative o veículo antes de o marcar como principal.',
      );
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.vehicle.updateMany({
        where: { ownerId: userId, id: { not: vehicleId } },
        data: { isMain: false },
      });
      return tx.vehicle.update({ where: { id: vehicleId }, data: { isMain: true } });
    });
    return toVehicle(updated);
  }

  async activate(userId: string, vehicleId: string): Promise<Vehicle> {
    const vehicle = await this.requireOwned(userId, vehicleId, true);
    if (vehicle.isActive) return toVehicle(vehicle);

    const activeCount = await this.prisma.vehicle.count({
      where: { ownerId: userId, isActive: true },
    });
    if (activeCount >= MAX_ACTIVE_VEHICLES) {
      throw new ApiException(
        'VEHICLE_LIMIT',
        HttpStatus.CONFLICT,
        `Limite de ${MAX_ACTIVE_VEHICLES} veículos ativos atingido.`,
      );
    }
    const updated = await this.prisma.vehicle.update({
      where: { id: vehicleId },
      data: { isActive: true },
    });
    return toVehicle(updated);
  }

  async setPhoto(userId: string, vehicleId: string, photoPath: string): Promise<Vehicle> {
    await this.requireOwned(userId, vehicleId, true);
    const updated = await this.prisma.vehicle.update({
      where: { id: vehicleId },
      data: { photoPath },
    });
    return toVehicle(updated);
  }

  async photoPath(userId: string, vehicleId: string): Promise<string | null> {
    const vehicle = await this.requireOwned(userId, vehicleId, true);
    return vehicle.photoPath;
  }

  /**
   * Acesso à garagem: veículo inexistente e veículo de outra conta produzem o
   * mesmo 404 (não revelar existência). Inativos são excluídos por omissão.
   */
  async requireOwned(
    userId: string,
    vehicleId: string,
    includeInactive = false,
  ): Promise<PrismaVehicle> {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: vehicleId, ownerId: userId },
    });
    if (!vehicle || (!includeInactive && !vehicle.isActive)) {
      throw new ApiException('VEHICLE_NOT_FOUND', HttpStatus.NOT_FOUND, 'Veículo não encontrado.');
    }
    return vehicle;
  }
}
