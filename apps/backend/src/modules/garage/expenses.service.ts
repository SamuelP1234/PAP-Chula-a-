import { HttpStatus, Injectable } from '@nestjs/common';
import type { ExpenseListResponse, ExpenseTotals } from '@chula/shared-types';
import type {
  ExpenseInput,
  ExpenseListQuery,
  ExpenseUpdateInput,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { toExpense } from './garage.mapper';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vehicles: VehiclesService,
  ) {}

  async list(
    userId: string,
    vehicleId: string,
    query: ExpenseListQuery,
  ): Promise<ExpenseListResponse> {
    await this.vehicles.requireOwned(userId, vehicleId);
    const where = {
      vehicleId,
      ...(query.category ? { category: query.category } : {}),
      ...(query.from || query.to
        ? {
            occurredAt: {
              ...(query.from ? { gte: query.from } : {}),
              ...(query.to ? { lte: query.to } : {}),
            },
          }
        : {}),
    };

    const [items, aggregate, grouped] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
        take: query.limit,
      }),
      this.prisma.expense.aggregate({ where, _sum: { amountCents: true }, _count: true }),
      this.prisma.expense.groupBy({ by: ['category'], where, _sum: { amountCents: true } }),
    ]);

    const totals: ExpenseTotals = {
      totalCents: aggregate._sum.amountCents ?? 0,
      count: typeof aggregate._count === 'number' ? aggregate._count : 0,
      byCategory: Object.fromEntries(
        grouped.map((group) => [group.category, group._sum.amountCents ?? 0]),
      ),
    };
    return { data: items.map(toExpense), totals };
  }

  async create(userId: string, vehicleId: string, input: ExpenseInput) {
    await this.vehicles.requireOwned(userId, vehicleId);
    const created = await this.prisma.expense.create({
      data: {
        vehicleId,
        category: input.category,
        amountCents: input.amountCents,
        occurredAt: input.occurredAt,
        odometerKm: input.odometerKm,
        note: input.note,
      },
    });
    return toExpense(created);
  }

  async update(userId: string, expenseId: string, input: ExpenseUpdateInput) {
    await this.requireOwned(userId, expenseId);
    const updated = await this.prisma.expense.update({
      where: { id: expenseId },
      data: {
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
        ...(input.occurredAt !== undefined ? { occurredAt: input.occurredAt } : {}),
        ...(input.odometerKm !== undefined ? { odometerKm: input.odometerKm } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
      },
    });
    return toExpense(updated);
  }

  async remove(userId: string, expenseId: string): Promise<void> {
    await this.requireOwned(userId, expenseId);
    await this.prisma.expense.delete({ where: { id: expenseId } });
  }

  private async requireOwned(userId: string, expenseId: string): Promise<void> {
    const expense = await this.prisma.expense.findFirst({
      where: { id: expenseId, vehicle: { ownerId: userId } },
      select: { id: true },
    });
    if (!expense) {
      throw new ApiException('EXPENSE_NOT_FOUND', HttpStatus.NOT_FOUND, 'Despesa não encontrada.');
    }
  }
}
