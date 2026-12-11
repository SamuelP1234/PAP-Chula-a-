import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import argon2 from 'argon2';
import type { AuthUser } from '@chula/shared-types';
import type { DeleteAccountInput, UpdateProfileInput } from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { toAuthUser } from './user.mapper';

export interface SessionSummary {
  id: string;
  deviceLabel: string | null;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  current: boolean;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Exportação dos próprios dados (RF-GEN-005): nunca dados de terceiros. */
  async exportOwnData(userId: string): Promise<Record<string, unknown>> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        profile: true,
        vehicles: {
          include: { refuellings: true, expenses: true, maintenance: true, documents: true },
        },
        bookings: { include: { payments: { include: { events: true } } } },
        drivenRides: { select: { id: true, status: true, departsAt: true } },
        notifications: { orderBy: { createdAt: 'desc' }, take: 200 },
        favorites: true,
        priceAlerts: true,
        notificationPrefs: true,
        pushTokens: { select: { token: true, platform: true, active: true, createdAt: true } },
        roadEventsReported: { select: { id: true, type: true, status: true, createdAt: true } },
      },
    });
    const { passwordHash: _passwordHash, ...safeUser } = user;
    void _passwordHash;
    this.logger.log(`Exportação de dados pessoais gerada para utilizador ${userId}`);
    return {
      exportedAt: new Date().toISOString(),
      formato: 'chula-ai-data-export/v1',
      utilizador: safeUser,
    };
  }

  /**
   * Eliminação (Volume VIII §4): confirmação por palavra-passe → revoga
   * sessões → anonimiza conta/perfil/foto/matrículas/moradas exatas e
   * apaga tokens/inbox próprios. O mínimo financeiro (eventos por ID de
   * utilizador) é preservado até validação jurídica em contrário.
   */
  async deleteOwnAccount(userId: string, input: DeleteAccountInput): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, status: true },
    });
    if (!user || user.status === 'DELETED') {
      throw new ApiException('NOT_FOUND', HttpStatus.NOT_FOUND, 'Utilizador não encontrado.');
    }
    const valid = await argon2.verify(user.passwordHash, input.password).catch(() => false);
    if (!valid) {
      throw new ApiException('INVALID_PASSWORD', HttpStatus.FORBIDDEN, 'Palavra-passe incorreta.');
    }

    const replacementHash = await argon2.hash(randomUUID(), { type: argon2.argon2id });
    await this.prisma.$transaction(async (tx) => {
      await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.pushToken.deleteMany({ where: { userId } });
      await tx.notificationPref.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.favorite.deleteMany({ where: { userId } });
      await tx.priceAlert.deleteMany({ where: { userId } });
      await tx.vehicle.updateMany({
        where: { ownerId: userId },
        data: { plate: 'ANONIMIZADO', plateMasked: '***', photoPath: null },
      });
      await tx.rideStop.updateMany({
        where: { ride: { driverId: userId } },
        data: { exactAddress: null },
      });
      await tx.userProfile.update({
        where: { userId },
        data: { displayName: 'Utilizador eliminado', photoPath: null },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          status: 'DELETED',
          deletedAt: new Date(),
          email: `deleted-${userId}@deleted.invalid`,
          passwordHash: replacementHash,
          emailVerifiedAt: null,
        },
      });
    });
    this.logger.log(`Conta anonimizada (eliminação pedida pelo utilizador ${userId})`);
  }

  async getAuthUser(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!user || user.status === 'DELETED') {
      throw new ApiException('NOT_FOUND', HttpStatus.NOT_FOUND, 'Utilizador não encontrado.');
    }
    return toAuthUser(user);
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<AuthUser> {
    await this.prisma.userProfile.upsert({
      where: { userId },
      update: {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.locale !== undefined ? { locale: input.locale } : {}),
        ...(input.theme !== undefined ? { theme: input.theme } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      },
      create: {
        userId,
        displayName: input.displayName ?? 'Utilizador',
        locale: input.locale ?? 'pt-PT',
        theme: input.theme ?? 'system',
        timezone: input.timezone ?? 'Europe/Lisbon',
      },
    });
    return this.getAuthUser(userId);
  }

  /** Linha do tempo própria (RF-AUT-010): só eventos do próprio utilizador. */
  async activityTimeline(userId: string, type: string | undefined): Promise<Array<Record<string, unknown>>> {
    const vehicleIds = (
      await this.prisma.vehicle.findMany({ where: { ownerId: userId }, select: { id: true } })
    ).map((vehicle) => vehicle.id);

    const [bookings, payments, roadEvents, refuellings] = await Promise.all([
      type === undefined || type === 'booking'
        ? this.prisma.booking.findMany({
            where: { passengerId: userId },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: { id: true, status: true, createdAt: true, rideId: true },
          })
        : Promise.resolve([]),
      type === undefined || type === 'payment'
        ? this.prisma.payment.findMany({
            where: { payerId: userId },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: { id: true, amountCents: true, method: true, createdAt: true, bookingId: true },
          })
        : Promise.resolve([]),
      type === undefined || type === 'road'
        ? this.prisma.roadEvent.findMany({
            where: { reporterId: userId },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: { id: true, type: true, status: true, createdAt: true, label: true },
          })
        : Promise.resolve([]),
      type === undefined || type === 'refuelling'
        ? this.prisma.refuelling.findMany({
            where: { vehicleId: { in: vehicleIds } },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: { id: true, totalCents: true, litres: true, createdAt: true, vehicleId: true },
          })
        : Promise.resolve([]),
    ]);

    const items: Array<Record<string, unknown>> = [
      ...bookings.map((booking) => ({
        kind: 'booking',
        id: booking.id,
        at: booking.createdAt.toISOString(),
        status: booking.status,
        entityId: booking.rideId,
      })),
      ...payments.map((payment) => ({
        kind: 'payment',
        id: payment.id,
        at: payment.createdAt.toISOString(),
        amountCents: payment.amountCents,
        method: payment.method,
        entityId: payment.bookingId,
      })),
      ...roadEvents.map((event) => ({
        kind: 'road',
        id: event.id,
        at: event.createdAt.toISOString(),
        status: event.status,
        type: event.type,
        label: event.label,
      })),
      ...refuellings.map((refuelling) => ({
        kind: 'refuelling',
        id: refuelling.id,
        at: refuelling.createdAt.toISOString(),
        totalCents: refuelling.totalCents,
        litres: Number(refuelling.litres),
        entityId: refuelling.vehicleId,
      })),
    ];
    return items
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .slice(0, 50);
  }

  async setProfilePhoto(userId: string, photoPath: string): Promise<AuthUser> {
    await this.prisma.userProfile.upsert({
      where: { userId },
      create: { userId, displayName: 'Utilizador', photoPath },
      update: { photoPath },
    });
    return this.getAuthUser(userId);
  }

  async profilePhotoPath(userId: string): Promise<string | null> {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { photoPath: true },
    });
    return profile?.photoPath ?? null;
  }

  async listSessions(userId: string, currentSessionId: string): Promise<SessionSummary[]> {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        deviceLabel: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
    });
    return sessions.map((session) => ({ ...session, current: session.id === currentSessionId }));
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const session = await this.prisma.userSession.findFirst({
      where: { id: sessionId, userId },
      select: { familyId: true },
    });
    if (!session) {
      throw new ApiException('NOT_FOUND', HttpStatus.NOT_FOUND, 'Sessão não encontrada.');
    }
    await this.prisma.userSession.updateMany({
      where: { familyId: session.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
