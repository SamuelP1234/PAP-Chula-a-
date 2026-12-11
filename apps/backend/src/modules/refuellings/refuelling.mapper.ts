import type { Refuelling as PrismaRefuelling } from '@prisma/client';
import type { Refuelling } from '@chula/shared-types';

export function toRefuelling(refuelling: PrismaRefuelling): Refuelling {
  return {
    id: refuelling.id,
    vehicleId: refuelling.vehicleId,
    occurredAt: refuelling.occurredAt.toISOString(),
    stationText: refuelling.stationText,
    fuelStationId: refuelling.fuelStationId,
    fuelType: refuelling.fuelType,
    totalCents: refuelling.totalCents,
    pricePerLitreEur: Number(refuelling.pricePerLitreEur),
    litres: Number(refuelling.litres),
    odometerKm: refuelling.odometerKm,
    isFullTank: refuelling.isFullTank,
    sourceOfPrice: refuelling.sourceOfPrice,
    createdAt: refuelling.createdAt.toISOString(),
    updatedAt: refuelling.updatedAt.toISOString(),
  };
}

export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Litros derivados do valor pago e do preço por litro (3 casas, como o schema). */
export function litresFrom(totalCents: number, pricePerLitreEur: number): number {
  return round(totalCents / 100 / pricePerLitreEur, 3);
}
