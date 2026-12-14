import type {
  Expense as PrismaExpense,
  MaintenanceRecord as PrismaMaintenance,
  VehicleDocument as PrismaDocument,
} from '@prisma/client';
import type {
  DocumentStatus,
  Expense,
  MaintenanceRecord,
  VehicleDocument,
} from '@chula/shared-types';

export function toExpense(expense: PrismaExpense): Expense {
  return {
    id: expense.id,
    vehicleId: expense.vehicleId,
    refuellingId: expense.refuellingId,
    category: expense.category,
    amountCents: expense.amountCents,
    occurredAt: expense.occurredAt.toISOString(),
    odometerKm: expense.odometerKm,
    note: expense.note,
    createdAt: expense.createdAt.toISOString(),
    updatedAt: expense.updatedAt.toISOString(),
  };
}

export function toMaintenance(record: PrismaMaintenance): MaintenanceRecord {
  return {
    id: record.id,
    vehicleId: record.vehicleId,
    kind: record.kind,
    title: record.title,
    amountCents: record.amountCents,
    occurredAt: record.occurredAt.toISOString(),
    odometerKm: record.odometerKm,
    nextDate: record.nextDate?.toISOString() ?? null,
    nextKm: record.nextKm,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

const DAY_MS = 86_400_000;

/** Datas de vencimento são date-only; a comparação é feita em UTC. */
export function documentState(
  dueDate: Date,
  alertDays: number,
): { status: DocumentStatus; daysUntilDue: number } {
  const today = new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const dueUtc = Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate());
  const daysUntilDue = Math.round((dueUtc - todayUtc) / DAY_MS);
  const status: DocumentStatus =
    daysUntilDue < 0 ? 'expired' : daysUntilDue <= alertDays ? 'expiring' : 'valid';
  return { status, daysUntilDue };
}

export function toDocument(document: PrismaDocument): VehicleDocument {
  const state = documentState(document.dueDate, document.alertDays);
  return {
    id: document.id,
    vehicleId: document.vehicleId,
    type: document.type,
    issuerText: document.issuerText,
    dueDate: document.dueDate.toISOString(),
    alertDays: document.alertDays,
    status: state.status,
    daysUntilDue: state.daysUntilDue,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
  };
}
