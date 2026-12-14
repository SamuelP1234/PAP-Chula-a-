import { describe, expect, it } from 'vitest';
import { buildFuelStationsPath, parseFuelTypeParam } from './fuel';

describe('pesquisa de postos (lib/fuel)', () => {
  it('sem coordenadas ordena por preço e mete q se tiver 2+ caracteres', () => {
    const path = buildFuelStationsPath({ q: 'Porto', fuel: 'diesel', lat: '', lng: '', radiusKm: '25' });
    expect(path).toContain('fuel=diesel');
    expect(path).toContain('sort=price');
    expect(path).toContain('q=Porto');
  });

  it('com par lat/lng válido ordena por distância e usa raio', () => {
    const path = buildFuelStationsPath({ q: '', fuel: 'lpg', lat: '41,15', lng: '-8.61', radiusKm: '10' });
    expect(path).toContain('sort=distance');
    expect(path).toContain('lat=41.15');
    expect(path).toContain('radiusKm=10');
  });

  it('uma só coordenada é ignorada (não parte a pesquisa)', () => {
    const path = buildFuelStationsPath({ q: 'x', fuel: 'diesel', lat: '41', lng: '', radiusKm: '25' });
    expect(path).not.toContain('lat=');
    expect(path).not.toContain('q=x');
  });

  it('valida parâmetro fuelType', () => {
    expect(parseFuelTypeParam('diesel')).toBe('diesel');
    expect(parseFuelTypeParam('rocket')).toBeNull();
    expect(parseFuelTypeParam(undefined)).toBeNull();
  });
});
