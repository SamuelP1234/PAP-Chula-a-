import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { HttpStatus } from '@nestjs/common';
import type { UserRole } from '@chula/shared-types';
import { ApiException } from '../../common/api-exception';
import type { AuthenticatedRequest } from '../../common/current-user.decorator';
import { PrismaService } from '../../database/prisma.service';

interface AccessTokenPayload {
  sub: string;
  sid: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest & { headers: Record<string, string | undefined> }>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new ApiException('UNAUTHENTICATED', HttpStatus.UNAUTHORIZED, 'Autenticação necessária.');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(header.slice('Bearer '.length));
    } catch {
      throw new ApiException('UNAUTHENTICATED', HttpStatus.UNAUTHORIZED, 'Sessão inválida ou expirada.');
    }

    const session = await this.prisma.userSession.findUnique({
      where: { id: payload.sid },
      include: { user: true },
    });
    const now = new Date();
    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt !== null ||
      session.expiresAt <= now
    ) {
      throw new ApiException('UNAUTHENTICATED', HttpStatus.UNAUTHORIZED, 'Sessão inválida ou expirada.');
    }
    if (session.user.status !== 'ACTIVE') {
      throw new ApiException('ACCOUNT_UNAVAILABLE', HttpStatus.FORBIDDEN, 'A conta não está ativa.');
    }

    request.user = {
      id: session.userId,
      role: session.user.role as UserRole,
      sessionId: session.id,
    };
    return true;
  }
}
