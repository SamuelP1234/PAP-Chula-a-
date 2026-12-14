import { describe, expect, it } from 'vitest';
import {
  PASSWORD_MIN_LENGTH,
  formatPlate,
  isCommonPassword,
  isValidPlate,
  passwordStrength,
  registerSchema,
  vehicleSchema,
} from './index';

const VALID_PASSWORD = 'CavaloAzul42!';

describe('shared-validation', () => {
  it('normaliza o e-mail e aceita registo válido com 8+ caracteres', () => {
    const parsed = registerSchema.parse({
      email: '  Pessoa@Example.PT ',
      password: VALID_PASSWORD,
      displayName: 'Pessoa',
    });
    expect(parsed.email).toBe('pessoa@example.pt');
    expect(parsed.locale).toBe('pt-PT');
    expect(PASSWORD_MIN_LENGTH).toBe(8);
  });

  it('recusa palavra-passe curta (<8)', () => {
    expect(() =>
      registerSchema.parse({
        email: 'pessoa@example.pt',
        password: 'curta7!',
        displayName: 'Pessoa',
      }),
    ).toThrow();
  });

  it('recusa passwords comuns/previsíveis, mesmo com 8+ caracteres', () => {
    for (const common of ['12345678', 'password', 'qwerty123', 'aaaaaaaa', 'abcdefgh']) {
      expect(isCommonPassword(common)).toBe(true);
      expect(() =>
        registerSchema.parse({ email: 'pessoa@example.pt', password: common, displayName: 'Pessoa' }),
      ).toThrow();
    }
    expect(isCommonPassword(VALID_PASSWORD)).toBe(false);
  });

  it('calcula força crescente com comprimento e variedade (sem exigir classes)', () => {
    expect(passwordStrength('curta')).toBe(0);
    expect(passwordStrength('bocadinho1')).toBeGreaterThanOrEqual(1);
    expect(passwordStrength('umacavaloeoutro42')).toBeGreaterThanOrEqual(2);
    expect(passwordStrength(VALID_PASSWORD)).toBe(3);
  });

  it('formata matrícula para XX-XX-XX automaticamente', () => {
    expect(formatPlate('aa00aa')).toBe('AA-00-AA');
    expect(formatPlate(' aa-00-aa ')).toBe('AA-00-AA');
    expect(formatPlate('12ab34')).toBe('12-AB-34');
    expect(formatPlate('AB12CD999')).toBe('AB-12-CD');
    expect(isValidPlate('AA-00-AA')).toBe(true);
    expect(isValidPlate('AA00AA')).toBe(false);
  });

  it('vehicleSchema normaliza matrícula e recusa inválidas', () => {
    const parsed = vehicleSchema.parse({
      type: 'car',
      brand: 'Marca',
      model: 'Modelo',
      year: 2020,
      fuelType: 'diesel',
      plate: 'aa00aa',
    });
    expect(parsed.plate).toBe('AA-00-AA');
    expect(() =>
      vehicleSchema.parse({
        type: 'car',
        brand: 'Marca',
        model: 'Modelo',
        year: 2020,
        fuelType: 'diesel',
        plate: 'AB1',
      }),
    ).toThrow();
  });

  it('recusa veículo sem matrícula', () => {
    expect(() =>
      vehicleSchema.parse({
        type: 'car',
        brand: 'Marca',
        model: 'Modelo',
        year: 2020,
        fuelType: 'diesel',
      }),
    ).toThrow();
  });
});
