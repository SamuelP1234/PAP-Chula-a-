import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  AdminStats,
  AdminUserOperational,
  AdminUserSummary,
  Report,
  UserRole,
} from '@chula/shared-types';
import type { ReportResolveInput } from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { RoadEventsService } from '../roadwatch/road-events.service';

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const first = local?.charAt(0) ?? '*';
  return `${first}***@${domain}`;
}

export function maskDisplayName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part, index) => (index === 0 ? `${part.charAt(0)}.` : `${part.charAt(0)}.`))
    .join(' ') || '***';
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roadEvents: RoadEventsService,
  ) {}

  async audit(
    adminId: string,
    action: string,
    targetKind: string,
    reason?: string,
    targetId?: string,
    meta?: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.adminAuditLog.create({
      data: { adminId, action, targetKind, targetId, reason, meta: meta as Prisma.InputJsonValue },
    });
  }

  async searchUsers(
    callerRole: UserRole,
    query: string | undefined,
    limit: number,
  ): Promise<AdminUserSummary[]> {
    const users = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(query
          ? {
              OR: [
                { email: { contains: query, mode: 'insensitive' } },
                { profile: { displayName: { contains: query, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: { profile: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    const masked = callerRole === 'SUPORTE';
    return users.map((user) => ({
      id: user.id,
      email: masked ? maskEmail(user.email) : user.email,
      displayName: masked
        ? maskDisplayName(user.profile?.displayName ?? 'Utilizador')
        : (user.profile?.displayName ?? 'Utilizador'),
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerifiedAt !== null,
      createdAt: user.createdAt.toISOString(),
    }));
  }

  async operationalUser(callerRole: UserRole, userId: string): Promise<AdminUserOperational> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: { profile: true },
    });
    if (!user) throw userNotFound();
    const [vehicles, ridesDriven, bookings, roadEvents] = await Promise.all([
      this.prisma.vehicle.count({ where: { ownerId: userId } }),
      this.prisma.ride.count({ where: { driverId: userId } }),
      this.prisma.booking.count({ where: { passengerId: userId } }),
      this.prisma.roadEvent.count({ where: { reporterId: userId } }),
    ]);
    const masked = callerRole === 'SUPORTE';
    return {
      id: user.id,
      email: masked ? maskEmail(user.email) : user.email,
      displayName: masked
        ? maskDisplayName(user.profile?.displayName ?? 'Utilizador')
        : (user.profile?.displayName ?? 'Utilizador'),
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerifiedAt !== null,
      createdAt: user.createdAt.toISOString(),
      counts: { vehicles, ridesDriven, bookings, roadEvents },
    };
  }

  async suspend(adminId: string, userId: string, reason: string): Promise<AdminUserSummary> {
    if (adminId === userId) {
      throw new ApiException('CANNOT_SUSPEND_SELF', HttpStatus.CONFLICT, 'Não pode suspender a própria conta.');
    }
    const user = await this.requireUser(userId);
    if (user.status === 'SUSPENDED') {
      throw new ApiException('ALREADY_SUSPENDED', HttpStatus.CONFLICT, 'A conta já está suspensa.');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { status: 'SUSPENDED' } });
      await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.adminAuditLog.create({
        data: { adminId, action: 'user_suspended', targetKind: 'user', targetId: userId, reason },
      });
      return tx.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true } });
    });
    return toSummary(updated, false);
  }

  async reactivate(adminId: string, userId: string, reason: string): Promise<AdminUserSummary> {
    const user = await this.requireUser(userId);
    if (user.status !== 'SUSPENDED') {
      throw new ApiException('NOT_SUSPENDED', HttpStatus.CONFLICT, 'A conta não está suspensa.');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: userId },
        data: { status: 'ACTIVE' },
        include: { profile: true },
      });
      await tx.adminAuditLog.create({
        data: { adminId, action: 'user_reactivated', targetKind: 'user', targetId: userId, reason },
      });
      return next;
    });
    return toSummary(updated, false);
  }

  async changeRole(adminId: string, userId: string, role: UserRole, reason?: string): Promise<AdminUserSummary> {
    if (adminId === userId) {
      throw new ApiException('CANNOT_CHANGE_SELF_ROLE', HttpStatus.CONFLICT, 'Não pode alterar o próprio papel.');
    }
    const user = await this.requireUser(userId);
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: userId },
        data: { role },
        include: { profile: true },
      });
      await tx.adminAuditLog.create({
        data: {
          adminId,
          action: 'user_role_changed',
          targetKind: 'user',
          targetId: userId,
          reason,
          meta: { from: user.role, to: role },
        },
      });
      return next;
    });
    return toSummary(updated, false);
  }

  async stats(): Promise<AdminStats> {
    const [usersTotal, byStatus, ridesTotal, roadEventsActive, reportsOpen] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.groupBy({ by: ['status'], where: { deletedAt: null }, _count: true }),
      this.prisma.ride.count(),
      this.prisma.roadEvent.count({ where: { status: 'ACTIVE' } }),
      this.prisma.report.count({ where: { status: 'OPEN' } }),
    ]);
    return {
      usersTotal,
      usersByStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count])) as AdminStats['usersByStatus'],
      ridesTotal,
      roadEventsActive,
      reportsOpen,
    };
  }

  async listAuditLogs(limit: number) {
    return this.prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        adminId: true,
        action: true,
        targetKind: true,
        targetId: true,
        reason: true,
        meta: true,
        createdAt: true,
      },
    });
  }

  // --- Reports / moderação ---

  async createReport(userId: string, targetId: string, reason: string): Promise<Report> {
    await this.roadEvents.getById(userId, targetId);
    const created = await this.prisma.report.create({
      data: { reporterId: userId, targetKind: 'road_event', targetId, reason },
    });
    return toReport(created);
  }

  async listReports(status?: string, limit = 50): Promise<Report[]> {
    const reports = await this.prisma.report.findMany({
      where: status ? { status: status as never } : {},
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return reports.map(toReport);
  }

  async resolveReport(
    adminId: string,
    reportId: string,
    input: ReportResolveInput,
  ): Promise<Report> {
    return this.prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({ where: { id: reportId } });
      if (!report) {
        throw new ApiException('REPORT_NOT_FOUND', HttpStatus.NOT_FOUND, 'Denúncia não encontrada.');
      }
      if (report.status !== 'OPEN') {
        throw new ApiException('REPORT_ALREADY_HANDLED', HttpStatus.CONFLICT, 'Esta denúncia já foi resolvida.');
      }
      const nextStatus = input.outcome === 'uphold' ? 'RESOLVED_UPHELD' : 'RESOLVED_DISMISSED';
      const updated = await tx.report.update({
        where: { id: reportId },
        data: {
          status: nextStatus,
          handledById: adminId,
          handledAt: new Date(),
          resolutionNote: input.note,
        },
      });
      if (input.outcome === 'uphold') {
        await tx.roadEvent.updateMany({
          where: { id: report.targetId, status: 'ACTIVE' },
          data: { status: 'REMOVED' },
        });
      }
      await tx.adminAuditLog.create({
        data: {
          adminId,
          action: input.outcome === 'uphold' ? 'report_upheld' : 'report_dismissed',
          targetKind: 'report',
          targetId: reportId,
          reason: input.note,
          meta: { roadEventId: report.targetId },
        },
      });
      return toReport(updated);
    });
  }

  async removeRoadEvent(adminId: string, eventId: string, reason: string): Promise<void> {
    await this.roadEvents.getById(adminId, eventId, true);
    await this.roadEvents.removeByAdmin(eventId);
    await this.audit(adminId, 'road_event_removed', 'road_event', reason, eventId);
  }

  private async requireUser(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, status: true, role: true },
    });
    if (!user) throw userNotFound();
    return user;
  }
}

function toSummary(
  user: {
    id: string;
    email: string;
    role: UserRole;
    status: AdminUserSummary['status'];
    emailVerifiedAt: Date | null;
    createdAt: Date;
    profile: { displayName: string } | null;
  },
  masked: boolean,
): AdminUserSummary {
  return {
    id: user.id,
    email: masked ? maskEmail(user.email) : user.email,
    displayName: masked
      ? maskDisplayName(user.profile?.displayName ?? 'Utilizador')
      : (user.profile?.displayName ?? 'Utilizador'),
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerifiedAt !== null,
    createdAt: user.createdAt.toISOString(),
  };
}

function toReport(report: {
  id: string;
  targetKind: Report['targetKind'];
  targetId: string;
  reason: string;
  status: Report['status'];
  createdAt: Date;
  handledAt: Date | null;
  resolutionNote: string | null;
}): Report {
  return {
    id: report.id,
    targetKind: report.targetKind,
    targetId: report.targetId,
    reason: report.reason,
    status: report.status,
    createdAt: report.createdAt.toISOString(),
    handledAt: report.handledAt?.toISOString() ?? null,
    resolutionNote: report.resolutionNote,
  };
}

function userNotFound(): ApiException {
  return new ApiException('USER_NOT_FOUND', HttpStatus.NOT_FOUND, 'Utilizador não encontrado.');
}
