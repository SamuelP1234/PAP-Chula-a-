import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import argon2 from 'argon2';
import type { AuthResponse, AuthTokens } from '@chula/shared-types';
import type {
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { AuthEmailService } from './auth-email.service';
import {
  DUMMY_PASSWORD_HASH,
  generateOpaqueToken,
  hashToken,
  newFamilyId,
} from './token.util';
import { toAuthUser, type UserWithProfile } from '../users/user.mapper';

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

const VERIFY_TTL_MS = 24 * 60 * 60 * 1_000;
const RESET_TTL_MS = 30 * 60 * 1_000;

export interface RegisterResult {
  status: 'VERIFICATION_SENT';
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly authEmail: AuthEmailService,
  ) {
    this.accessTtlSeconds = this.config.get<number>('JWT_ACCESS_TTL_SECONDS') ?? 900;
    const days = this.config.get<number>('REFRESH_TTL_DAYS') ?? 30;
    this.refreshTtlMs = days * 24 * 60 * 60 * 1_000;
  }

  /**
   * Resposta genérica para não revelar se o e-mail já existe (anti-enumeração).
   * Conta nova: cria utilizador/perfil + token de verificação e envia e-mail.
   * Conta existente: envia aviso para o endereço, sem criar nada.
   */
  async register(input: RegisterInput): Promise<RegisterResult> {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      await this.trySend(() => this.authEmail.sendExistingAccountNotice(existing.email));
      return { status: 'VERIFICATION_SENT' };
    }

    const passwordHash = await argon2.hash(input.password, ARGON2_OPTIONS);
    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        profile: {
          create: {
            displayName: input.displayName,
            locale: input.locale,
            theme: 'system',
            timezone: 'Europe/Lisbon',
          },
        },
      },
      include: { profile: true },
    });

    const token = await this.createEmailToken(user.id, 'VERIFY_EMAIL', VERIFY_TTL_MS);
    await this.trySend(() => this.authEmail.sendVerification(user.email, token));

    return { status: 'VERIFICATION_SENT' };
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: { profile: true },
    });

    // Verifica sempre um hash (real ou descartável) para reduzir diferenças de tempo.
    const passwordOk = await argon2
      .verify(user?.passwordHash ?? DUMMY_PASSWORD_HASH, input.password)
      .catch(() => false);

    if (!user || !passwordOk) {
      throw new ApiException('INVALID_CREDENTIALS', HttpStatus.UNAUTHORIZED, 'E-mail ou palavra-passe incorretos.');
    }
    if (user.status !== 'ACTIVE') {
      throw new ApiException('ACCOUNT_UNAVAILABLE', HttpStatus.FORBIDDEN, 'A conta não está ativa.');
    }

    return this.issueSession(user, input.deviceLabel);
  }

  async refresh(refreshToken: string): Promise<AuthResponse> {
    const session = await this.prisma.userSession.findUnique({
      where: { refreshHash: hashToken(refreshToken) },
      include: { user: { include: { profile: true } } },
    });

    if (!session) {
      throw new ApiException('INVALID_REFRESH', HttpStatus.UNAUTHORIZED, 'Sessão inválida.');
    }

    const now = new Date();
    if (session.revokedAt) {
      // Reutilização de refresh já rotado: derruba a família inteira (RN-AUT-03).
      await this.revokeFamily(session.familyId);
      throw new ApiException('REFRESH_REUSED', HttpStatus.UNAUTHORIZED, 'Sessão revogada. Inicie sessão novamente.');
    }
    if (session.expiresAt <= now) {
      await this.revokeFamily(session.familyId);
      throw new ApiException('REFRESH_EXPIRED', HttpStatus.UNAUTHORIZED, 'Sessão expirada. Inicie sessão novamente.');
    }
    if (session.user.status !== 'ACTIVE') {
      throw new ApiException('ACCOUNT_UNAVAILABLE', HttpStatus.FORBIDDEN, 'A conta não está ativa.');
    }

    const rotated = await this.rotateSession(session.id, session.userId, session.familyId, session.deviceLabel);
    return this.buildAuthResponse(session.user, rotated.sessionId, rotated.refreshToken);
  }

  async logout(userId: string, sessionId: string): Promise<void> {
    const session = await this.prisma.userSession.findFirst({
      where: { id: sessionId, userId },
      select: { familyId: true },
    });
    if (!session) {
      throw new ApiException('UNAUTHENTICATED', HttpStatus.UNAUTHORIZED, 'Sessão inválida.');
    }
    await this.revokeFamily(session.familyId);
  }

  async verifyEmail(token: string): Promise<void> {
    const record = await this.prisma.emailToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });
    if (!record || record.kind !== 'VERIFY_EMAIL' || record.usedAt || record.expiresAt <= new Date()) {
      throw new ApiException('INVALID_TOKEN', HttpStatus.BAD_REQUEST, 'Token inválido ou expirado.');
    }

    await this.prisma.$transaction([
      this.prisma.emailToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      }),
    ]);
  }

  async resendVerification(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt || user.status !== 'ACTIVE') {
      return; // resposta idêntica, sem revelar existência
    }
    const token = await this.createEmailToken(user.id, 'VERIFY_EMAIL', VERIFY_TTL_MS);
    await this.trySend(() => this.authEmail.sendVerification(user.email, token));
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'ACTIVE') {
      return;
    }
    const token = await this.createEmailToken(user.id, 'RESET_PASSWORD', RESET_TTL_MS);
    await this.trySend(() => this.authEmail.sendPasswordReset(user.email, token));
  }

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const record = await this.prisma.emailToken.findUnique({
      where: { tokenHash: hashToken(input.token) },
    });
    if (!record || record.kind !== 'RESET_PASSWORD' || record.usedAt || record.expiresAt <= new Date()) {
      throw new ApiException('INVALID_TOKEN', HttpStatus.BAD_REQUEST, 'Token inválido ou expirado.');
    }

    const passwordHash = await argon2.hash(input.password, ARGON2_OPTIONS);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.emailToken.update({ where: { id: record.id }, data: { usedAt: now } }),
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      this.prisma.userSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  }

  async changePassword(userId: string, currentSessionId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new ApiException('NOT_FOUND', HttpStatus.NOT_FOUND, 'Utilizador não encontrado.');
    }
    const ok = await argon2.verify(user.passwordHash, currentPassword).catch(() => false);
    if (!ok) {
      throw new ApiException('INVALID_CREDENTIALS', HttpStatus.UNAUTHORIZED, 'Palavra-passe atual incorreta.');
    }

    const passwordHash = await argon2.hash(newPassword, ARGON2_OPTIONS);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.userSession.updateMany({
        where: { userId, revokedAt: null, id: { not: currentSessionId } },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issueSession(user: UserWithProfile, deviceLabel?: string): Promise<AuthResponse> {
    const familyId = newFamilyId();
    const refreshToken = generateOpaqueToken();
    const session = await this.prisma.userSession.create({
      data: {
        userId: user.id,
        refreshHash: hashToken(refreshToken),
        familyId,
        deviceLabel: deviceLabel?.slice(0, 120),
        expiresAt: new Date(Date.now() + this.refreshTtlMs),
      },
    });
    return this.buildAuthResponse(user, session.id, refreshToken);
  }

  private async rotateSession(
    oldSessionId: string,
    userId: string,
    familyId: string,
    deviceLabel: string | null,
  ): Promise<{ sessionId: string; refreshToken: string }> {
    const refreshToken = generateOpaqueToken();
    const now = new Date();
    const sessionId = await this.prisma.$transaction(async (tx) => {
      await tx.userSession.update({
        where: { id: oldSessionId },
        data: { revokedAt: now, lastUsedAt: now },
      });
      const next = await tx.userSession.create({
        data: {
          userId,
          refreshHash: hashToken(refreshToken),
          familyId,
          deviceLabel,
          expiresAt: new Date(Date.now() + this.refreshTtlMs),
        },
      });
      return next.id;
    });
    return { sessionId, refreshToken };
  }

  private async buildAuthResponse(
    user: UserWithProfile,
    sessionId: string,
    refreshToken: string,
  ): Promise<AuthResponse> {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, sid: sessionId },
      { expiresIn: this.accessTtlSeconds },
    );
    const tokens: AuthTokens = {
      accessToken,
      refreshToken,
      accessExpiresInSeconds: this.accessTtlSeconds,
    };
    return { ...tokens, user: toAuthUser(user) };
  }

  private async createEmailToken(
    userId: string,
    kind: 'VERIFY_EMAIL' | 'RESET_PASSWORD',
    ttlMs: number,
  ): Promise<string> {
    const raw = generateOpaqueToken();
    // Só o token mais recente de cada tipo fica válido (Agente 2/segurança).
    await this.prisma.$transaction([
      this.prisma.emailToken.updateMany({
        where: { userId, kind, usedAt: null },
        data: { usedAt: new Date() },
      }),
      this.prisma.emailToken.create({
        data: {
          userId,
          kind,
          tokenHash: hashToken(raw),
          expiresAt: new Date(Date.now() + ttlMs),
        },
      }),
    ]);
    return raw;
  }

  /** Falha de e-mail não deve rebentar o registo; o utilizador pode reenviar. */
  private async trySend(send: () => Promise<void>): Promise<void> {
    try {
      await send();
    } catch (error) {
      this.logger.warn(
        `Falha ao enviar e-mail transacional (${error instanceof Error ? error.name : 'erro desconhecido'})`,
      );
    }
  }
}

// Referência usada apenas para tipagem de transações com o client gerado.
export type AuthTransaction = Prisma.TransactionClient;
