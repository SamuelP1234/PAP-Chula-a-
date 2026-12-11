import { describe, expect, it } from 'vitest';
import { DUMMY_PASSWORD_HASH, generateOpaqueToken, hashToken, newFamilyId } from './token.util';

describe('token.util', () => {
  it('faz hash SHA-256 determinístico com 64 hex', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });

  it('gera tokens opacos distintos e com entropia suficiente', () => {
    const a = generateOpaqueToken();
    const b = generateOpaqueToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(60);
  });

  it('gera famílias UUID válidas e distintas', () => {
    expect(newFamilyId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newFamilyId()).not.toBe(newFamilyId());
  });

  it('hash descartável é Argon2id válido', () => {
    expect(DUMMY_PASSWORD_HASH.startsWith('$argon2id$')).toBe(true);
  });
});
