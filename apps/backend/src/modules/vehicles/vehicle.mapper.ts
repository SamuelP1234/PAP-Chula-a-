import type { Vehicle as PrismaVehicle } from '@prisma/client';
import type { Vehicle } from '@chula/shared-types';

/** Matrícula completa só é devolvida ao dono; fora disso usa-se sempre a máscara. */
export function maskPlate(plate: string): string {
  const normalized = plate.trim().toUpperCase();
  const alphanumeric = [...normalized].reduce<number[]>((positions, char, index) => {
    if (/[A-Z0-9]/.test(char)) positions.push(index);
    return positions;
  }, []);
  if (alphanumeric.length <= 4) {
    return [...normalized].map((char) => (/[A-Z0-9]/.test(char) ? '*' : char)).join('');
  }
  const keep = new Set([
    ...alphanumeric.slice(0, 2),
    ...alphanumeric.slice(-2),
  ]);
  return [...normalized]
    .map((char, index) => (/[A-Z0-9]/.test(char) && !keep.has(index) ? '*' : char))
    .join('');
}

export function toVehicle(vehicle: PrismaVehicle): Vehicle {
  return {
    id: vehicle.id,
    kind: vehicle.kind,
    type: vehicle.type,
    brand: vehicle.brand,
    model: vehicle.model,
    version: vehicle.version,
    year: vehicle.year,
    fuelType: vehicle.fuelType,
    displacementCc: vehicle.displacementCc,
    plate: vehicle.plate,
    plateMasked: vehicle.plateMasked,
    odometerKm: vehicle.odometerKm,
    consumptionL100Declared:
      vehicle.consumptionL100Declared === null ? null : Number(vehicle.consumptionL100Declared),
    photoPath: vehicle.photoPath,
    category: vehicle.category,
    isMain: vehicle.isMain,
    isActive: vehicle.isActive,
    countryCode: vehicle.countryCode,
    createdAt: vehicle.createdAt.toISOString(),
    updatedAt: vehicle.updatedAt.toISOString(),
  };
}
