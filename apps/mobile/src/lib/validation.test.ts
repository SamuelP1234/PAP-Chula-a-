import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from '@chula/shared-validation';

describe('contratos de auth usados pelo mobile', () => {
  it('aceita login normalizado', () => {
    const parsed = loginSchema.parse({ email: '  Pessoa@Example.pt ', password: 'x' });
    expect(parsed.email).toBe('pessoa@example.pt');
  });

  it('exige palavra-passe de 12 caracteres no registo', () => {
    expect(
      registerSchema.safeParse({
        email: 'pessoa@example.pt',
        password: 'curta',
        displayName: 'Pessoa',
      }).success,
    ).toBe(false);
  });
});
