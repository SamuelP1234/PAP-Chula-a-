import { describe, expect, it } from 'vitest';
import { validateEnv } from './env';

const VALID = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_ACCESS_SECRET: 'x'.repeat(48),
};

describe('validateEnv', () => {
  it('aplica valores por omissão seguros', () => {
    const env = validateEnv(VALID);
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.JWT_ACCESS_TTL_SECONDS).toBe(900);
  });

  it('recusa segredo JWT curto', () => {
    expect(() => validateEnv({ ...VALID, JWT_ACCESS_SECRET: 'curto' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('recusa URL de base de dados em falta', () => {
    expect(() => validateEnv({ JWT_ACCESS_SECRET: 'x'.repeat(48) })).toThrow(/DATABASE_URL/);
  });
});
