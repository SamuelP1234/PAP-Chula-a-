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
export interface AmountInput {
  totalCents?: number;
  pricePerLitreEur?: number;
  litres?: number;
}

export interface ResolvedAmounts {
  totalCents: number;
  pricePerLitreEur: number;
  litres: number;
}

/**
 * Resolve 2-de-3 valores (DEC-046): dados quaisquer dois entre valor total,
 * preço/L e litros, calcula o terceiro. Com os três, valida consistência.
 */
export function resolveAmounts(input: AmountInput): ResolvedAmounts {
  const provided = [input.totalCents, input.pricePerLitreEur, input.litres].filter(
    (value) => value !== undefined,
  );
  if (provided.length < 2) {
    throw new Error('Indique pelo menos dois de: valor total, preço por litro, litros.');
  }
  const { totalCents, pricePerLitreEur, litres } = input;
  if (totalCents !== undefined && pricePerLitreEur !== undefined && litres !== undefined) {
    const implied = litresFrom(totalCents, pricePerLitreEur);
    if (Math.abs(implied - litres) > 0.05) {
      throw new Error('Valor total, preço por litro e litros são inconsistentes entre si.');
    }
    return { totalCents, pricePerLitreEur, litres };
  }
  if (totalCents !== undefined && pricePerLitreEur !== undefined) {
    return { totalCents, pricePerLitreEur, litres: litresFrom(totalCents, pricePerLitreEur) };
  }
  if (totalCents !== undefined && litres !== undefined) {
    return {
      totalCents,
      pricePerLitreEur: Math.round((totalCents / 100 / litres) * 1000) / 1000,
      litres,
    };
  }
  // pricePerLitreEur + litres
  return {
    totalCents: Math.round((pricePerLitreEur as number) * (litres as number) * 100),
    pricePerLitreEur: pricePerLitreEur as number,
    litres: litres as number,
  };
}

export function litresFrom(totalCents: number, pricePerLitreEur: number): number {
  return round(totalCents / 100 / pricePerLitreEur, 3);
}
