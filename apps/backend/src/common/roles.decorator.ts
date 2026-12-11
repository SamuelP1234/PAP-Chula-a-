import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@chula/shared-types';

export const ROLES_KEY = 'roles';

/** Restringe o endpoint a papéis (DEC-024). Usar com RolesGuard. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
