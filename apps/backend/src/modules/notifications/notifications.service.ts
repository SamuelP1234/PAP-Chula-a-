import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import type {
  AppNotification,
  NotificationCategory,
  NotificationPref,
} from '@chula/shared-types';
import { NOTIFICATION_CATEGORIES } from '@chula/shared-types';
import type { NotificationListQuery, NotificationPrefsInput } from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { EmailProvider } from './email/email.provider';

type Db = PrismaService | Prisma.TransactionClient;

export interface NewNotification {
  userId: string;
  kind: string;
  title: string;
  body: string;
  entityKind?: string;
  entityId?: string;
}

/**
 * Inbox interno (MVP PT-first: título/corpo em texto). E-mail/push respeitam
 * preferências por categoria; o envio push fica pendente de provedor
 * configurado (tokens já são registados).
 */
export function categoryForKind(kind: string): NotificationCategory {
  if (kind.startsWith('booking_')) return 'booking';
  if (kind.startsWith('payment_')) return 'payment';
  if (kind.startsWith('ride_')) return 'ride';
  if (kind.startsWith('road_')) return 'road';
  return 'system';
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailProvider,
    private readonly config: ConfigService,
  ) {}

  async create(db: Db, input: NewNotification): Promise<void> {
    const created = await db.notification.create({
      data: {
        userId: input.userId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        entityKind: input.entityKind,
        entityId: input.entityId,
      },
      select: { id: true },
    });
    // Best-effort pós-inserção (MVP): e-mail/push nunca derrubam a ação
    // principal. Agendado para o tick seguinte; em transação pode correr
    // antes do commit em casos raros — risco aceite e documentado.
    setImmediate(() => {
      void this.dispatch(created.id).catch((error: unknown) => {
        this.logger.warn(
          `Falha no envio de notificação ${created.id}: ${error instanceof Error ? error.message : 'erro desconhecido'}`,
        );
      });
    });
  }

  /** Envia e-mail/push conforme preferências. Só chamado via create(). */
  async dispatch(notificationId: string): Promise<void> {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
      include: { user: { select: { email: true } } },
    });
    if (!notification) return;
    const category = categoryForKind(notification.kind);
    const pref = await this.prisma.notificationPref.findUnique({
      where: { userId_category: { userId: notification.userId, category } },
      select: { emailEnabled: true, pushEnabled: true },
    });
    const emailEnabled = pref?.emailEnabled ?? true;
    const pushEnabled = pref?.pushEnabled ?? true;
    const expoBase = this.config.get<string>('EXPO_PUSH_BASE_URL', 'https://exp.host/~/api/v2/push/send');

    if (emailEnabled) {
      try {
        await this.email.send({
          to: notification.user.email,
          subject: notification.title,
          text: `${notification.body}\n\n— Chula Aí (PAP). Abra a app para mais detalhes.`,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'erro desconhecido';
        this.logger.warn(`E-mail de notificação não enviado (${notificationId}): ${message}`);
      }
    }

    if (!pushEnabled) return;
    const tokens = await this.prisma.pushToken.findMany({
      where: { userId: notification.userId, active: true },
      select: { id: true, token: true },
    });
    const expoTokens = tokens.filter(
      (row) => row.token.startsWith('ExponentPushToken[') || row.token.startsWith('ExpoPushToken['),
    );
    if (expoTokens.length === 0) return;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(expoBase, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(
          expoTokens.map((row) => ({
            to: row.token,
            title: notification.title,
            body: notification.body,
            sound: 'default',
            data: {
              kind: notification.kind,
              entityKind: notification.entityKind ?? undefined,
              entityId: notification.entityId ?? undefined,
            },
          })),
        ),
        signal: controller.signal,
      });
      if (!response.ok) {
        this.logger.warn(`Expo Push respondeu HTTP ${response.status} (${notificationId})`);
        return;
      }
      const payload = (await response.json().catch(() => null)) as {
        data?: Array<{ status?: string; details?: { error?: string } }>;
      } | null;
      const tickets = payload?.data ?? [];
      for (const [index, ticket] of tickets.entries()) {
        if (ticket?.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
          const row = expoTokens[index];
          if (row) {
            await this.prisma.pushToken.update({
              where: { id: row.id },
              data: { active: false },
            });
          }
        }
      }
    } catch (error) {
      this.logger.warn(
        `Push não enviado (${notificationId}): ${error instanceof Error ? error.message : 'erro desconhecido'}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async list(userId: string, query: NotificationListQuery): Promise<AppNotification[]> {
    const items = await this.prisma.notification.findMany({
      where: {
        userId,
        ...(query.unread ? { readAt: null } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: query.limit,
    });
    return items.map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      body: item.body,
      entityKind: item.entityKind,
      entityId: item.entityId,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    }));
  }

  async markRead(userId: string, notificationId: string): Promise<AppNotification> {
    const updated = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId, readAt: null },
      data: { readAt: new Date() },
    });
    if (updated.count === 0) {
      const existing = await this.prisma.notification.findFirst({
        where: { id: notificationId, userId },
      });
      if (!existing) {
        throw new ApiException('NOTIFICATION_NOT_FOUND', HttpStatus.NOT_FOUND, 'Notificação não encontrada.');
      }
      return {
        id: existing.id,
        kind: existing.kind,
        title: existing.title,
        body: existing.body,
        entityKind: existing.entityKind,
        entityId: existing.entityId,
        readAt: existing.readAt?.toISOString() ?? null,
        createdAt: existing.createdAt.toISOString(),
      };
    }
    const item = await this.prisma.notification.findUniqueOrThrow({ where: { id: notificationId } });
    return {
      id: item.id,
      kind: item.kind,
      title: item.title,
      body: item.body,
      entityKind: item.entityKind,
      entityId: item.entityId,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    };
  }

  async prefs(userId: string): Promise<NotificationPref[]> {
    const rows = await this.prisma.notificationPref.findMany({ where: { userId } });
    const byCategory = new Map(rows.map((row) => [row.category, row]));
    return NOTIFICATION_CATEGORIES.map((category: NotificationCategory) => {
      const row = byCategory.get(category);
      return {
        category,
        emailEnabled: row?.emailEnabled ?? true,
        pushEnabled: row?.pushEnabled ?? true,
      };
    });
  }

  async updatePrefs(userId: string, input: NotificationPrefsInput): Promise<NotificationPref[]> {
    await this.prisma.notificationPref.upsert({
      where: { userId_category: { userId, category: input.category } },
      create: {
        userId,
        category: input.category,
        emailEnabled: input.emailEnabled ?? true,
        pushEnabled: input.pushEnabled ?? true,
      },
      update: {
        ...(input.emailEnabled !== undefined ? { emailEnabled: input.emailEnabled } : {}),
        ...(input.pushEnabled !== undefined ? { pushEnabled: input.pushEnabled } : {}),
      },
    });
    return this.prefs(userId);
  }

  async registerPushToken(userId: string, token: string, platform: string): Promise<void> {
    await this.prisma.pushToken.upsert({
      where: { token },
      create: { userId, token, platform, active: true },
      update: { userId, platform, active: true },
    });
  }
}
