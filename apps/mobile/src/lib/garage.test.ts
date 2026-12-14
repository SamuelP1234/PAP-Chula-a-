import { describe, expect, it } from 'vitest';
import {
  dateInputToIso,
  parseKm,
  parseLitres,
  parseMoneyToCents,
  parsePricePerLitre,
  previewLitres,
} from './garage';

describe('helpers da garagem (cliente)', () => {
  it('converte dinheiro PT/EN para cêntimos', () => {
    expect(parseMoneyToCents('72,00')).toBe(7200);
    expect(parseMoneyToCents('72')).toBe(7200);
    expect(parseMoneyToCents(' 12,5 €')).toBe(1250);
    expect(parseMoneyToCents('0')).toBeNull();
    expect(parseMoneyToCents('-5')).toBeNull();
    expect(parseMoneyToCents('abc')).toBeNull();
    expect(parseMoneyToCents('1,234')).toBeNull();
  });

  it('aceita preço por litro com 3 casas', () => {
    expect(parsePricePerLitre('1,799')).toBe(1.799);
    expect(parsePricePerLitre('1.8')).toBe(1.8);
    expect(parsePricePerLitre('0')).toBeNull();
    expect(parsePricePerLitre('1,2345')).toBeNull();
  });

  it('calcula litros iguais ao servidor', () => {
    expect(previewLitres(7200, 1.8)).toBe(40);
    expect(previewLitres(null, 1.8)).toBeNull();
    expect(previewLitres(100, null)).toBeNull();
  });

  it('aceita litros com vírgula/ponto até 3 casas', () => {
    expect(parseLitres('40,5')).toBe(40.5);
    expect(parseLitres('40.125')).toBe(40.125);
    expect(parseLitres('0')).toBeNull();
    expect(parseLitres('-3')).toBeNull();
    expect(parseLitres('1,2345')).toBeNull();
  });

  it('valida km e datas', () => {
    expect(parseKm('30000')).toBe(30000);
    expect(parseKm('30 000')).toBe(30000);
    expect(parseKm('-1')).toBeNull();
    expect(dateInputToIso('2026-12-11')).toBe('2026-12-11T12:00:00.000Z');
    expect(dateInputToIso('2026-02-31')).toBeNull();
    expect(dateInputToIso('11/12/2026')).toBeNull();
  });
});
