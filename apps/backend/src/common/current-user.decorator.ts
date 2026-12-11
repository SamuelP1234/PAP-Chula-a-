import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserRole } from '@chula/shared-types';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  sessionId: string;
}

export interface AuthenticatedRequest {
  user?: AuthenticatedUser;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      throw new Error('CurrentUser usado sem JwtAuthGuard');
    }
    return request.user;
  },
);
