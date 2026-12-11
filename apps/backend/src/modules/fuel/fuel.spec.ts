import { describe, expect, it } from 'vitest';
import {
  lisbonLocalToUtc,
  mapFuelLabelToType,
  parseLocalizedPrice,
  selectFuelTypes,
} from './dgeg-fuel.source';

describe('adaptador DGEG (funções puras)', () => {
  it('converte preços localizados', () => {
    expect(parseLocalizedPrice('2,124 €/litro')).toBe(2.124);
    expect(parseLocalizedPrice('1,621 €')).toBe(1.621);
    expect(parseLocalizedPrice(1.8)).toBe(1.8);
    expect(() => parseLocalizedPrice('abc')).toThrow();
  });

  it('mapeia rótulos para tipos internos', () => {
    expect(mapFuelLabelToType('Gasolina simples 95')).toBe('gasoline_95');
    expect(mapFuelLabelToType('Gasolina 98')).toBe('gasoline_98');
    expect(mapFuelLabelToType('Gasóleo simples')).toBe('diesel');
    expect(mapFuelLabelToType('GPL Auto')).toBe('lpg');
    expect(mapFuelLabelToType('Biodiesel B15')).toBe('diesel');
    expect(mapFuelLabelToType(null)).toBe('other');
  });

  it('escolhe IDs rodoviários da taxonomia pelos rótulos preferidos ao vivo', () => {
    const selected = selectFuelTypes([
      { id: 2101, label: 'Gasóleo simples', roadFuel: true },
      { id: 3201, label: 'Gasolina simples 95', roadFuel: true },
      { id: 3400, label: 'Gasolina 98', roadFuel: true },
      { id: 1120, label: 'GPL Auto', roadFuel: true },
      { id: 2155, label: 'Gasóleo de aquecimento', roadFuel: false },
    ]);
    expect(selected.diesel?.id).toBe(2101);
    expect(selected.gasoline_95?.id).toBe(3201);
    expect(selected.gasoline_98?.id).toBe(3400);
    expect(selected.lpg?.id).toBe(1120);
  });

  it('converte horas Europe/Lisbon para UTC com e sem horário de verão', () => {
    // Inverno: Lisboa = UTC+0. Verão: Lisboa = UTC+1.
    expect(lisbonLocalToUtc('2026-12-07 08:00')?.toISOString()).toBe('2026-12-07T08:00:00.000Z');
    expect(lisbonLocalToUtc('2026-07-01 08:00')?.toISOString()).toBe('2026-07-01T07:00:00.000Z');
    expect(lisbonLocalToUtc('inválido')).toBeNull();
    expect(lisbonLocalToUtc(null)).toBeNull();
  });
});
