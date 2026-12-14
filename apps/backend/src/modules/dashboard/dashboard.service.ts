import { Injectable } from '@nestjs/common';
import type {
  DashboardRecommendation,
  DashboardSummary,
  ExpenseCategory,
} from '@chula/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { documentState } from '../garage/garage.mapper';
import { RefuellingsService } from '../refuellings/refuellings.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly refuellings: RefuellingsService,
  ) {}

  async summary(userId: string, monthInput?: string): Promise<DashboardSummary> {
    const month = monthInput ?? currentMonth();
    const [year, monthNumber] = month.split('-').map(Number) as [number, number];
    const from = new Date(Date.UTC(year, monthNumber - 1, 1));
    const to = new Date(Date.UTC(year, monthNumber, 1));

    const vehicles = await this.prisma.vehicle.findMany({
      where: { ownerId: userId, isActive: true },
      orderBy: { isMain: 'desc' },
    });
    const vehicleIds = vehicles.map((vehicle) => vehicle.id);

    // Despesas de combustível criadas automaticamente a partir de
    // abastecimentos são contadas em refuellingCents — excluí-las aqui
    // evita dupla contagem quando o cliente soma os dois campos (DEC-046).
    const manualExpenseWhere = {
      vehicleId: { in: vehicleIds },
      refuellingId: null,
      occurredAt: { gte: from, lt: to },
    };
    const [expenseGroups, expenseSum, refuellingSum] = await Promise.all([
      this.prisma.expense.groupBy({
        by: ['category'],
        where: manualExpenseWhere,
        _sum: { amountCents: true },
      }),
      this.prisma.expense.aggregate({
        where: manualExpenseWhere,
        _sum: { amountCents: true },
      }),
      this.prisma.refuelling.aggregate({
        where: { vehicleId: { in: vehicleIds }, occurredAt: { gte: from, lt: to } },
        _sum: { totalCents: true },
      }),
    ]);

    const vehicleViews = await Promise.all(
      vehicles.map(async (vehicle) => {
        const consumption = await this.refuellings.consumption(userId, vehicle.id, {});
        return {
          vehicleId: vehicle.id,
          brand: vehicle.brand,
          model: vehicle.model,
          odometerKm: vehicle.odometerKm,
          consumptionL100: consumption.effective.l100,
          consumptionSource: consumption.effective.source,
        };
      }),
    );

    return {
      month,
      expensesCents: expenseSum._sum.amountCents ?? 0,
      expensesByCategory: Object.fromEntries(
        expenseGroups.map((group) => [group.category, group._sum.amountCents ?? 0]),
      ) as Partial<Record<ExpenseCategory, number>>,
      refuellingCents: refuellingSum._sum.totalCents ?? 0,
      vehicles: vehicleViews,
    };
  }

  /**
   * Recomendações transparentes (DriveSmart mínimo): só com dados
   * suficientes e sempre com os números que explicam a regra.
   */
  async recommendations(userId: string): Promise<DashboardRecommendation[]> {
    const vehicles = await this.prisma.vehicle.findMany({
      where: { ownerId: userId, isActive: true },
      include: {
        documents: true,
        maintenance: { orderBy: { occurredAt: 'desc' }, take: 5 },
      },
    });
    const recommendations: DashboardRecommendation[] = [];

    for (const vehicle of vehicles) {
      for (const document of vehicle.documents) {
        const state = documentState(document.dueDate, document.alertDays);
        if (state.status === 'expired') {
          recommendations.push({
            kind: 'document_expired',
            vehicleId: vehicle.id,
            details: { type: document.type, daysUntilDue: state.daysUntilDue },
          });
        } else if (state.status === 'expiring') {
          recommendations.push({
            kind: 'document_expiring',
            vehicleId: vehicle.id,
            details: { type: document.type, daysUntilDue: state.daysUntilDue },
          });
        }
      }

      for (const record of vehicle.maintenance) {
        const dueByDate = record.nextDate !== null && record.nextDate.getTime() <= Date.now();
        const dueByKm = record.nextKm !== null && record.nextKm <= vehicle.odometerKm;
        if (dueByDate || dueByKm) {
          recommendations.push({
            kind: 'maintenance_due',
            vehicleId: vehicle.id,
            details: {
              title: record.title,
              ...(record.nextDate ? { nextDate: record.nextDate.toISOString().slice(0, 10) } : {}),
              ...(record.nextKm !== null ? { nextKm: record.nextKm } : {}),
              odometerKm: vehicle.odometerKm,
            },
          });
          break;
        }
      }

      const consumption = await this.refuellings.consumption(userId, vehicle.id, {});
      const samples = [...consumption.samples].sort((a, b) => (a.endedAt < b.endedAt ? -1 : 1));
      if (samples.length >= 3) {
        const latest = samples.at(-1)!;
        const previous = samples.slice(0, -1);
        const previousAverage =
          previous.reduce((sum, sample) => sum + sample.l100 * sample.distanceKm, 0) /
          Math.max(1, previous.reduce((sum, sample) => sum + sample.distanceKm, 0));
        if (previousAverage > 0 && latest.l100 > previousAverage * 1.15) {
          recommendations.push({
            kind: 'consumption_up',
            vehicleId: vehicle.id,
            details: {
              latestL100: latest.l100,
              previousAverageL100: Math.round(previousAverage * 100) / 100,
              sampleCount: samples.length,
            },
          });
        }
      }
    }
    return recommendations;
  }
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}
