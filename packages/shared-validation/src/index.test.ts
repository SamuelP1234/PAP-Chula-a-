import { describe, expect, it } from 'vitest';
import { PASSWORD_MIN_LENGTH, registerSchema, vehicleSchema } from './index';

describe('shared-validation', () => {
  it('normaliza o e-mail e aceita registo válido', () => {
    const parsed = registerSchema.parse({
      email: '  Pessoa@Example.PT ',
      password: 'a'.repeat(PASSWORD_MIN_LENGTH),
      displayName: 'Pessoa',
    });
    expect(parsed.email).toBe('pessoa@example.pt');
    expect(parsed.locale).toBe('pt-PT');
  });

  it('recusa palavra-passe curta', () => {
    expect(() =>
      registerSchema.parse({
        email: 'pessoa@example.pt',
        password: 'curta',
        displayName: 'Pessoa',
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
