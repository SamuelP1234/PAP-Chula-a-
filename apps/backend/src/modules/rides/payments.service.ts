import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  BookingBalance,
  Payment,
  PaymentEventView,
  PaymentStatus,
} from '@chula/shared-types';
import type {
  PaymentCorrectInput,
  PaymentCreateInput,
  PaymentPartialInput,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { toCostEstimate } from './ride.mapper';
import { buildTextPdf } from './pdf';

const PAYMENT_INCLUDE = { events: { orderBy: { createdAt: 'asc' as const } } } satisfies Prisma.PaymentInclude;
type PaymentRow = Prisma.PaymentGetPayload<{ include: typeof PAYMENT_INCLUDE }>;

const BANK_DETAILS_PATTERN = /\b(?:PT50|IBAN|VISA|MASTERCARD)\b|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b|\b\d{2}\s\d{4}\s\d{4}\s\d{3}\b/i;

export function derivePayment(row: PaymentRow): Payment {
  let status: PaymentStatus = 'DECLARED';
  let confirmedCents = 0;
  const events: PaymentEventView[] = row.events.map((event) => ({
    id: event.id,
    kind: event.kind,
    actorId: event.actorId,
    amountCents: event.amountCents,
    reason: event.reason,
    createdAt: event.createdAt.toISOString(),
  }));
  for (const event of row.events) {
    switch (event.kind) {
      case 'declared':
      case 'corrected':
        status = 'DECLARED';
        break;
      case 'partial':
        confirmedCents += event.amountCents ?? 0;
        status = 'PARTIAL';
        break;
      case 'confirmed':
        confirmedCents += event.amountCents ?? row.amountCents;
        status = 'CONFIRMED';
        break;
      case 'rejected':
        status = 'REJECTED';
        break;
      case 'cancelled':
        status = 'CANCELLED';
        break;
    }
  }
  return {
    id: row.id,
    bookingId: row.bookingId,
    payerId: row.payerId,
    method: row.method,
    amountCents: row.amountCents,
    declaredAt: row.declaredAt.toISOString(),
    currency: row.currency,
    note: row.note,
    status,
    confirmedCents,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    events,
  };
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async declare(userId: string, input: PaymentCreateInput): Promise<Payment> {
    if (input.note && BANK_DETAILS_PATTERN.test(input.note)) {
      throw bankDetailsError();
    }
    const booking = await this.prisma.booking.findUnique({
      where: { id: input.bookingId },
      include: { ride: { select: { status: true, currency: true, driverId: true } } },
    });
    if (!booking || booking.passengerId !== userId) {
      throw new ApiException('BOOKING_NOT_FOUND', HttpStatus.NOT_FOUND, 'Reserva não encontrada.');
    }
    if (booking.status !== 'ACCEPTED') {
      throw new ApiException('BOOKING_NOT_ACCEPTED', HttpStatus.CONFLICT, 'Só se pode declarar pagamento numa reserva aceite.');
    }
    if (booking.ride.status === 'CANCELLED') {
      throw new ApiException('RIDE_CANCELLED', HttpStatus.CONFLICT, 'A viagem está cancelada.');
    }

    const expected = await this.expectedForBooking(input.bookingId);
    if (expected !== null && input.amountCents > expected && !input.justification) {
      throw new ApiException(
        'AMOUNT_ABOVE_EXPECTED',
        HttpStatus.BAD_REQUEST,
        'Valor acima do esperado exige justificação (justification).',
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          bookingId: input.bookingId,
          payerId: userId,
          method: input.method,
          amountCents: input.amountCents,
          declaredAt: input.declaredAt,
          currency: booking.ride.currency,
          note: input.note,
        },
        include: PAYMENT_INCLUDE,
      });
      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id,
          actorId: userId,
          kind: 'declared',
          amountCents: input.amountCents,
        },
      });
      await this.notifications.create(tx, {
        userId: booking.ride.driverId,
        kind: 'payment_declared',
        title: 'Pagamento declarado',
        body: 'Um passageiro declarou um pagamento. Confirme ou marque parcial.',
        entityKind: 'payment',
        entityId: payment.id,
      });
      return tx.payment.findUniqueOrThrow({ where: { id: payment.id }, include: PAYMENT_INCLUDE });
    });
    return derivePayment(created);
  }

  async confirm(driverId: string, paymentId: string): Promise<Payment> {
    const payment = await this.driverAction(driverId, paymentId, async (tx, payment, derived) => {
      if (derived.status !== 'DECLARED' && derived.status !== 'PARTIAL') {
        throw notActionable();
      }
      await tx.paymentEvent.create({
        data: {
          paymentId,
          actorId: driverId,
          kind: 'confirmed',
          amountCents: payment.amountCents - derived.confirmedCents,
        },
      });
    });
    await this.notifyPayer(payment, 'payment_confirmed', 'Pagamento confirmado', 'O condutor confirmou o seu pagamento.');
    return payment;
  }

  async partial(driverId: string, paymentId: string, input: PaymentPartialInput): Promise<Payment> {
    const payment = await this.driverAction(driverId, paymentId, async (tx, payment, derived) => {
      if (derived.status !== 'DECLARED' && derived.status !== 'PARTIAL') {
        throw notActionable();
      }
      const remaining = payment.amountCents - derived.confirmedCents;
      if (input.amountCents > remaining) {
        throw new ApiException('AMOUNT_ABOVE_REMAINING', HttpStatus.BAD_REQUEST, 'O parcial não pode exceder o valor declarado por confirmar.');
      }
      await tx.paymentEvent.create({
        data: { paymentId, actorId: driverId, kind: 'partial', amountCents: input.amountCents },
      });
    });
    await this.notifyPayer(payment, 'payment_partial', 'Pagamento parcial', 'O condutor aceitou parte do valor declarado.');
    return payment;
  }

  async reject(driverId: string, paymentId: string, reason: string): Promise<Payment> {
    const payment = await this.driverAction(driverId, paymentId, async (tx, _payment, derived) => {
      if (derived.status === 'CONFIRMED' || derived.status === 'CANCELLED') throw notActionable();
      await tx.paymentEvent.create({
        data: { paymentId, actorId: driverId, kind: 'rejected', reason },
      });
    });
    await this.notifyPayer(payment, 'payment_rejected', 'Pagamento recusado', 'O condutor recusou o pagamento declarado. Veja o motivo no detalhe.');
    return payment;
  }

  private async notifyPayer(payment: Payment, kind: string, title: string, body: string): Promise<void> {
    await this.notifications.create(this.prisma, {
      userId: payment.payerId,
      kind,
      title,
      body,
      entityKind: 'payment',
      entityId: payment.id,
    });
  }

  async correct(userId: string, paymentId: string, input: PaymentCorrectInput): Promise<Payment> {
    const peek = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      select: { payerId: true },
    });
    if (!peek || peek.payerId !== userId) {
      throw paymentNotFound();
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: PAYMENT_INCLUDE,
      });
      const derived = derivePayment(payment);
      if (derived.status === 'CONFIRMED' || derived.status === 'CANCELLED' || derived.status === 'PARTIAL') {
        throw new ApiException(
          'PAYMENT_NOT_CORRECTABLE',
          HttpStatus.CONFLICT,
          'Pagamento confirmado/parcial não se corrige aqui; registe um novo pagamento ou peça correção ao condutor.',
        );
      }
      if (input.newAmountCents !== undefined) {
        await tx.payment.update({
          where: { id: paymentId },
          data: { amountCents: input.newAmountCents },
        });
      }
      if (input.method !== undefined) {
        await tx.payment.update({ where: { id: paymentId }, data: { method: input.method } });
      }
      await tx.paymentEvent.create({
        data: {
          paymentId,
          actorId: userId,
          kind: 'corrected',
          amountCents: input.newAmountCents ?? payment.amountCents,
          reason: input.reason,
        },
      });
      const updated = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: PAYMENT_INCLUDE,
      });
      return derivePayment(updated);
    });
  }

  async cancelPayment(userId: string, paymentId: string, reason: string): Promise<Payment> {
    const peek = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      select: { payerId: true },
    });
    if (!peek || peek.payerId !== userId) throw paymentNotFound();

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: PAYMENT_INCLUDE,
      });
      const derived = derivePayment(payment);
      if (derived.status === 'CONFIRMED' || derived.status === 'CANCELLED') throw notActionable();
      await tx.paymentEvent.create({
        data: { paymentId, actorId: userId, kind: 'cancelled', reason },
      });
      const updated = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: PAYMENT_INCLUDE,
      });
      return derivePayment(updated);
    });
  }

  async balanceForBooking(userId: string, bookingId: string): Promise<BookingBalance> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { ride: { select: { driverId: true, currency: true } }, payments: { include: PAYMENT_INCLUDE } },
    });
    if (!booking || (booking.passengerId !== userId && booking.ride.driverId !== userId)) {
      throw new ApiException('BOOKING_NOT_FOUND', HttpStatus.NOT_FOUND, 'Reserva não encontrada.');
    }
    const payments = booking.payments.map(derivePayment);
    const receivedCents = payments
      .filter((payment) => payment.status === 'CONFIRMED' || payment.status === 'PARTIAL')
      .reduce((sum, payment) => sum + payment.confirmedCents, 0);
    const estimate = await this.prisma.costEstimate.findFirst({
      where: { rideId: booking.rideId },
      orderBy: { version: 'desc' },
      include: { shares: true },
    });
    const share = estimate?.shares.find((candidate) => candidate.bookingId === bookingId);
    const expectedCents = share?.amountCents ?? null;
    const outstandingCents =
      expectedCents === null ? null : Math.max(0, expectedCents - receivedCents);
    return {
      bookingId,
      rideId: booking.rideId,
      currency: booking.ride.currency,
      expectedCents,
      receivedCents,
      outstandingCents,
      overpaidCents: expectedCents === null ? 0 : Math.max(0, receivedCents - expectedCents),
      state:
        expectedCents === null
          ? 'NO_EXPECTED'
          : receivedCents === 0
            ? 'PENDING'
            : receivedCents < expectedCents
              ? 'PARTIAL'
              : receivedCents === expectedCents
                ? 'PAID'
                : 'OVERPAID',
      estimateVersion: estimate?.version ?? null,
      payments,
    };
  }

  async costsForRide(userId: string, rideId: string, history: boolean) {
    const ride = await this.prisma.ride.findUnique({
      where: { id: rideId },
      select: { driverId: true, currency: true },
    });
    if (!ride) throw new ApiException('RIDE_NOT_FOUND', HttpStatus.NOT_FOUND, 'Viagem não encontrada.');
    const isDriver = ride.driverId === userId;
    const myBooking = await this.prisma.booking.findFirst({
      where: { rideId, passengerId: userId, status: 'ACCEPTED' },
      select: { id: true },
    });
    if (!isDriver && !myBooking) {
      throw new ApiException('FORBIDDEN', HttpStatus.FORBIDDEN, 'Custos visíveis só a participantes aceites e ao condutor.');
    }
    const estimates = await this.prisma.costEstimate.findMany({
      where: { rideId },
      orderBy: { version: 'desc' },
      include: { shares: true },
      take: history ? 20 : 1,
    });
    return estimates.map((estimate) => {
      const view = toCostEstimate(estimate, ride.driverId, ride.currency);
      if (!isDriver) {
        view.shares = view.shares.filter((share) => share.userId === userId);
      }
      return view;
    });
  }

  async costsForBooking(userId: string, bookingId: string) {
    const balance = await this.balanceForBooking(userId, bookingId);
    const all = await this.costsForRide(userId, balance.rideId, true);
    return all.map((estimate) => ({
      ...estimate,
      shares: estimate.shares.filter(
        (share) => share.bookingId === bookingId || share.userId === userId,
      ),
    }));
  }

  /** Resumo PDF da viagem (RF-PAG-006): servidor, só participantes. */
  async summaryPdf(userId: string, rideId: string): Promise<Buffer> {
    const ride = await this.prisma.ride.findUnique({
      where: { id: rideId },
      include: {
        driver: { include: { profile: true } },
        vehicle: true,
        stops: { orderBy: { seq: 'asc' } },
        bookings: { where: { status: 'ACCEPTED' }, include: { passenger: { include: { profile: true } } } },
      },
    });
    if (!ride) throw new ApiException('RIDE_NOT_FOUND', HttpStatus.NOT_FOUND, 'Viagem não encontrada.');
    const isDriver = ride.driverId === userId;
    const myBooking = ride.bookings.find((booking) => booking.passengerId === userId);
    if (!isDriver && !myBooking) {
      throw new ApiException('FORBIDDEN', HttpStatus.FORBIDDEN, 'Resumo visível só a participantes aceites e ao condutor.');
    }

    const estimate = await this.prisma.costEstimate.findFirst({
      where: { rideId },
      orderBy: { version: 'desc' },
      include: { shares: true },
    });
    const shareUserIds = estimate ? [...new Set(estimate.shares.map((share) => share.userId))] : [];
    const shareUsers = await this.prisma.user.findMany({
      where: { id: { in: shareUserIds } },
      include: { profile: true },
    });
    const nameById = new Map(shareUsers.map((user) => [user.id, user.profile?.displayName ?? 'Utilizador']));

    const bookingIds = isDriver ? ride.bookings.map((booking) => booking.id) : myBooking ? [myBooking.id] : [];
    const paymentRows = bookingIds.length
      ? await this.prisma.payment.findMany({
          where: { bookingId: { in: bookingIds } },
          include: PAYMENT_INCLUDE,
          orderBy: { createdAt: 'asc' },
        })
      : [];

    const eur = (cents: number) => `${(cents / 100).toFixed(2)} EUR`;
    const lines: string[] = [
      'Chula Ai - Resumo da viagem',
      `Condutor: ${ride.driver.profile?.displayName ?? 'Condutor'}`,
      `Veiculo: ${ride.vehicle.brand} ${ride.vehicle.model} (${ride.vehicle.plateMasked})`,
      `Partida: ${ride.departsAt.toISOString()}`,
      `Percurso: ${ride.stops.map((stop) => stop.label).join(' -> ')}`,
      '',
    ];
    if (estimate) {
      lines.push(
        `Estimativa v${estimate.version} (${estimate.method}): total ${eur(estimate.totalCents)}`,
        `  combustivel ${eur(estimate.fuelCents)} + portagens ${eur(estimate.tollsCents + estimate.globalTollsCents)}`,
        'Quotas:',
      );
      const visibleShares = isDriver
        ? estimate.shares
        : estimate.shares.filter((share) => share.userId === userId);
      for (const share of visibleShares) {
        lines.push(
          `  ${nameById.get(share.userId) ?? 'Utilizador'}: ${eur(share.amountCents)} (${Number(share.distanceKm).toFixed(2)} km)`,
        );
      }
    } else {
      lines.push('Sem estimativa de custos registada.');
    }
    lines.push('', 'Pagamentos registados (externos a registar na app):');
    if (paymentRows.length === 0) lines.push('  (nenhum)');
    for (const row of paymentRows) {
      const derived = derivePayment(row);
      lines.push(
        `  ${derived.method} ${eur(derived.amountCents)} estado ${derived.status} confirmado ${eur(derived.confirmedCents)}`,
      );
    }
    lines.push('', 'Documento gerado pelo servidor Chula Ai (PAP). Valores sao quotas estimadas.');
    return buildTextPdf(lines);
  }

  /** Lembrete de pagamento pendente (RF-PAG-007): 1 por reserva/24h. */
  async remind(driverId: string, bookingId: string): Promise<{ notified: boolean }> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { ride: { select: { driverId: true } } },
    });
    if (!booking || booking.ride.driverId !== driverId) {
      throw new ApiException('BOOKING_NOT_FOUND', HttpStatus.NOT_FOUND, 'Reserva não encontrada.');
    }
    if (booking.status !== 'ACCEPTED') {
      throw new ApiException('BOOKING_NOT_ACCEPTED', HttpStatus.CONFLICT, 'Só se lembre pagamento de reservas aceites.');
    }
    const balance = await this.balanceForBooking(driverId, bookingId);
    if (!balance.outstandingCents || balance.outstandingCents <= 0) {
      throw new ApiException('NOTHING_OUTSTANDING', HttpStatus.CONFLICT, 'Não há valor em falta nesta reserva.');
    }
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await this.prisma.notification.findFirst({
      where: { userId: booking.passengerId, kind: 'payment_reminder', entityId: bookingId, createdAt: { gt: since } },
      select: { id: true },
    });
    if (recent) {
      throw new ApiException('REMINDER_TOO_SOON', HttpStatus.TOO_MANY_REQUESTS, 'Já foi enviado um lembrete nas últimas 24h.');
    }
    await this.notifications.create(this.prisma, {
      userId: booking.passengerId,
      kind: 'payment_reminder',
      title: 'Pagamento em falta',
      body: `Falta registar ${(balance.outstandingCents / 100).toFixed(2)} EUR da sua parte na viagem.`,
      entityKind: 'booking',
      entityId: bookingId,
    });
    return { notified: true };
  }

  private async expectedForBooking(bookingId: string): Promise<number | null> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: { rideId: true },
    });
    if (!booking) return null;
    const estimate = await this.prisma.costEstimate.findFirst({
      where: { rideId: booking.rideId },
      orderBy: { version: 'desc' },
      include: { shares: true },
    });
    return estimate?.shares.find((share) => share.bookingId === bookingId)?.amountCents ?? null;
  }

  private async driverAction(
    driverId: string,
    paymentId: string,
    action: (
      tx: Prisma.TransactionClient,
      payment: PaymentRow,
      derived: Payment,
    ) => Promise<void>,
  ): Promise<Payment> {
    const peek = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      select: { booking: { select: { ride: { select: { driverId: true } } } } },
    });
    if (!peek || peek.booking.ride.driverId !== driverId) throw paymentNotFound();

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: PAYMENT_INCLUDE,
      });
      await action(tx, payment, derivePayment(payment));
      const updated = await tx.payment.findUniqueOrThrow({
        where: { id: paymentId },
        include: PAYMENT_INCLUDE,
      });
      return derivePayment(updated);
    });
  }
}

function paymentNotFound(): ApiException {
  return new ApiException('PAYMENT_NOT_FOUND', HttpStatus.NOT_FOUND, 'Pagamento não encontrado.');
}

function notActionable(): ApiException {
  return new ApiException('PAYMENT_NOT_ACTIONABLE', HttpStatus.CONFLICT, 'Este pagamento já não aceita esta ação.');
}

function bankDetailsError(): ApiException {
  return new ApiException(
    'BANK_DETAILS_NOT_ALLOWED',
    HttpStatus.BAD_REQUEST,
    'Não registe IBAN, cartão ou credenciais bancárias: o pagamento é externo e a app só guarda o registo.',
  );
}
