import { createHash, randomBytes, randomUUID } from 'node:crypto';

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function generateOpaqueToken(): string {
  return randomBytes(48).toString('base64url');
}

export function newFamilyId(): string {
  return randomUUID();
}

/** Hash Argon2id descartável para igualar o tempo de resposta em e-mails inexistentes. */
export const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$wO8pFFXkS8LZvu3SKwm+0w$cTgHwkN1jgUP+GPkG+DmOpoZrOYxwxGfBoViMRENb7I';
