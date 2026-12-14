import { FUEL_TYPES, type FuelStationSummary, type FuelType } from '@chula/shared-types';

export interface FuelSearchInput {
  q: string;
  fuel: FuelType;
  lat: string;
  lng: string;
  radiusKm: string;
}

/** Mesmo contrato de pesquisa da lista de postos (fuel.tsx), reutilizável no mapa. */
export function buildFuelStationsPath(input: FuelSearchInput, limit = 20): string {
  const params = new URLSearchParams({ fuel: input.fuel, sort: 'price', limit: String(limit) });
  if (input.q.trim().length >= 2) params.set('q', input.q.trim());
  const lat = Number(input.lat.trim().replace(',', '.'));
  const lng = Number(input.lng.trim().replace(',', '.'));
  if (input.lat.trim() && input.lng.trim() && Number.isFinite(lat) && Number.isFinite(lng)) {
    params.set('lat', String(lat));
    params.set('lng', String(lng));
    params.set('radiusKm', input.radiusKm.trim() || '25');
    params.set('sort', 'distance');
  }
  return `/fuel-stations?${params.toString()}`;
}

export function parseFuelTypeParam(value: unknown): FuelType | null {
  return typeof value === 'string' && (FUEL_TYPES as readonly string[]).includes(value)
    ? (value as FuelType)
    : null;
}

/** Preço (mais recente) de um combustível num posto, se existir. */
export function priceForFuel(
  station: FuelStationSummary,
  fuel: FuelType,
): FuelStationSummary['prices'][number] | undefined {
  return station.prices.find((price) => price.fuelType === fuel) ?? station.prices[0];
}
