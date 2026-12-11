import { HttpStatus, Injectable } from '@nestjs/common';
import type { VehicleDocument } from '@chula/shared-types';
import type { DocumentInput, DocumentUpdateInput } from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { toDocument } from './garage.mapper';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vehicles: VehiclesService,
  ) {}

  async list(userId: string, vehicleId: string): Promise<VehicleDocument[]> {
    await this.vehicles.requireOwned(userId, vehicleId);
    const documents = await this.prisma.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { dueDate: 'asc' },
    });
    return documents.map(toDocument);
  }

  async create(userId: string, vehicleId: string, input: DocumentInput): Promise<VehicleDocument> {
    await this.vehicles.requireOwned(userId, vehicleId);
    const created = await this.prisma.vehicleDocument.create({
      data: {
        vehicleId,
        type: input.type,
        issuerText: input.issuerText,
        dueDate: input.dueDate,
        alertDays: input.alertDays,
      },
    });
    return toDocument(created);
  }

  async update(
    userId: string,
    documentId: string,
    input: DocumentUpdateInput,
  ): Promise<VehicleDocument> {
    await this.requireOwned(userId, documentId);
    const updated = await this.prisma.vehicleDocument.update({
      where: { id: documentId },
      data: {
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.issuerText !== undefined ? { issuerText: input.issuerText } : {}),
        ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
        ...(input.alertDays !== undefined ? { alertDays: input.alertDays } : {}),
      },
    });
    return toDocument(updated);
  }

  async remove(userId: string, documentId: string): Promise<void> {
    await this.requireOwned(userId, documentId);
    await this.prisma.vehicleDocument.delete({ where: { id: documentId } });
  }

  private async requireOwned(userId: string, documentId: string): Promise<void> {
    const document = await this.prisma.vehicleDocument.findFirst({
      where: { id: documentId, vehicle: { ownerId: userId } },
      select: { id: true },
    });
    if (!document) {
      throw new ApiException(
        'DOCUMENT_NOT_FOUND',
        HttpStatus.NOT_FOUND,
        'Documento não encontrado.',
      );
    }
  }
}
