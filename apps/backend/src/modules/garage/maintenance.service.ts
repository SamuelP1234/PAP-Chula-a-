import { HttpStatus, Injectable } from '@nestjs/common';
import type { MaintenanceRecord } from '@chula/shared-types';
import type {
  MaintenanceInput,
  MaintenanceUpdateInput,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { toMaintenance } from './garage.mapper';

@Injectable()
export class MaintenanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vehicles: VehiclesService,
  ) {}

  async list(userId: string, vehicleId: string, limit: number): Promise<MaintenanceRecord[]> {
    await this.vehicles.requireOwned(userId, vehicleId);
    const records = await this.prisma.maintenanceRecord.findMany({
      where: { vehicleId },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    });
    return records.map(toMaintenance);
  }

  async create(
    userId: string,
    vehicleId: string,
    input: MaintenanceInput,
  ): Promise<MaintenanceRecord> {
    await this.vehicles.requireOwned(userId, vehicleId);
    const created = await this.prisma.maintenanceRecord.create({
      data: {
        vehicleId,
        kind: input.kind,
        title: input.title,
        amountCents: input.amountCents,
        occurredAt: input.occurredAt,
        odometerKm: input.odometerKm,
        nextDate: input.nextDate,
        nextKm: input.nextKm,
      },
    });
    return toMaintenance(created);
  }

  async update(
    userId: string,
    maintenanceId: string,
    input: MaintenanceUpdateInput,
  ): Promise<MaintenanceRecord> {
    await this.requireOwned(userId, maintenanceId);
    const updated = await this.prisma.maintenanceRecord.update({
      where: { id: maintenanceId },
      data: {
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
        ...(input.occurredAt !== undefined ? { occurredAt: input.occurredAt } : {}),
        ...(input.odometerKm !== undefined ? { odometerKm: input.odometerKm } : {}),
        ...(input.nextDate !== undefined ? { nextDate: input.nextDate } : {}),
        ...(input.nextKm !== undefined ? { nextKm: input.nextKm } : {}),
      },
    });
    return toMaintenance(updated);
  }

  async remove(userId: string, maintenanceId: string): Promise<void> {
    await this.requireOwned(userId, maintenanceId);
    await this.prisma.maintenanceRecord.delete({ where: { id: maintenanceId } });
  }

  private async requireOwned(userId: string, maintenanceId: string): Promise<void> {
    const record = await this.prisma.maintenanceRecord.findFirst({
      where: { id: maintenanceId, vehicle: { ownerId: userId } },
      select: { id: true },
    });
    if (!record) {
      throw new ApiException(
        'MAINTENANCE_NOT_FOUND',
        HttpStatus.NOT_FOUND,
        'Registo de manutenção não encontrado.',
      );
    }
  }
}
