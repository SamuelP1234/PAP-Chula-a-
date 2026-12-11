import type { AuthUser } from '@chula/shared-types';
import type { Prisma } from '@prisma/client';

export type UserWithProfile = Prisma.UserGetPayload<{ include: { profile: true } }>;

export function toAuthUser(user: UserWithProfile): AuthUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerifiedAt !== null,
    profile: {
      displayName: user.profile?.displayName ?? 'Utilizador',
      locale: (user.profile?.locale as AuthUser['profile']['locale']) ?? 'pt-PT',
      theme: (user.profile?.theme as AuthUser['profile']['theme']) ?? 'system',
      timezone: user.profile?.timezone ?? 'Europe/Lisbon',
      photoPath: user.profile?.photoPath ?? null,
    },
  };
}
