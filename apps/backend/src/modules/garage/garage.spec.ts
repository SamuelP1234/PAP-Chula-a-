import { describe, expect, it } from 'vitest';
import { documentState } from './garage.mapper';
import { litresFrom, round } from '../refuellings/refuelling.mapper';
import { maskPlate } from '../vehicles/vehicle.mapper';

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

describe('regras da garagem', () => {
  it('mascara a matrícula preservando separadores e extremos', () => {
    expect(maskPlate('AA-00-DD')).toBe('AA-**-DD');
    expect(maskPlate('aa00dd')).toBe('AA**DD');
    expect(maskPlate('AB-12')).toBe('**-**');
  });

  it('deriva litros do valor pago e do preço por litro', () => {
    expect(litresFrom(7200, 1.8)).toBe(40);
    expect(litresFrom(7000, 1.75)).toBe(40);
    expect(litresFrom(999, 1.999)).toBe(4.997);
    expect(round(12.3456, 2)).toBe(12.35);
  });

  it('classifica documentos por dias até ao vencimento', () => {
    expect(documentState(daysFromNow(-1), 30)).toMatchObject({ status: 'expired' });
    expect(documentState(daysFromNow(10), 30)).toMatchObject({ status: 'expiring' });
    expect(documentState(daysFromNow(10), 0)).toMatchObject({ status: 'valid' });
    expect(documentState(daysFromNow(60), 30)).toMatchObject({ status: 'valid' });
  });
});
