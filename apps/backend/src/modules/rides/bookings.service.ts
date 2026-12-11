import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Booking } from '@chula/shared-types';
import type { BookingRequestInput } from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { CostsService } from './costs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { occupiedSeatsPerSegment } from './costs';
import { lockRide } from './rides.service';
import { toBooking } from './ride.mapper';

const BOOKING_INCLUDE = {
  boardStop: true,
  alightStop: true,
  passenger: { include: { profile: true } },
  ride: { select: { driverId: true } },
} satisfies Prisma.BookingInclude;

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly costs: CostsService,
    private readonly notifications: NotificationsService,
  ) {}

  async request(userId: string, rideId: string, input: BookingRequestInput): Promise<Booking> {
    let createdId = '';
    await this.prisma.$transaction(async (tx) => {
      await lockRide(tx, rideId);
      const ride = await tx.ride.findUnique({
        where: { id: rideId },
        include: { stops: { orderBy: { seq: 'asc' } } },
      });
      if (!ride) throw rideNotFound();
      if (ride.status !== 'SCHEDULED') {
        throw new ApiException('RIDE_CANCELLED', HttpStatus.CONFLICT, 'Esta viagem está cancelada.');
      }
      if (ride.departsAt.getTime() <= Date.now()) {
        throw new ApiException('RIDE_DEPARTED', HttpStatus.CONFLICT, 'Esta viagem já partiu.');
      }
      if (ride.driverId === userId) {
        throw new ApiException('OWN_RIDE', HttpStatus.CONFLICT, 'O condutor não pode pedir lugar na própria viagem.');
      }
      const seqByStop = new Map(ride.stops.map((stop) => [stop.id, stop.seq]));
      const boardSeq = seqByStop.get(input.boardStopId);
      const alightSeq = seqByStop.get(input.alightStopId);
      if (boardSeq === undefined || alightSeq === undefined || boardSeq >= alightSeq) {
        throw new ApiException('INVALID_STOPS', HttpStatus.BAD_REQUEST, 'Embarque tem de ser anterior ao desembarque nesta viagem.');
      }
      const duplicate = await tx.booking.findFirst({
        where: {
          rideId,
          passengerId: userId,
          status: { in: ['REQUESTED', 'ACCEPTED'] },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ApiException('DUPLICATE_ACTIVE_BOOKING', HttpStatus.CONFLICT, 'Já tem um pedido ativo nesta viagem.');
      }

      const twentyFourHours = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const expiresAt = ride.departsAt < twentyFourHours ? ride.departsAt : twentyFourHours;
      const created = await tx.booking.create({
        data: {
          rideId,
          passengerId: userId,
          boardStopId: input.boardStopId,
          alightStopId: input.alightStopId,
          seats: input.seats,
          message: input.message,
          expiresAt,
        },
        select: { id: true },
      });
      createdId = created.id;
      await this.notifications.create(tx, {
        userId: ride.driverId,
        kind: 'booking_requested',
        title: 'Novo pedido de boleia',
        body: 'Tem um novo pedido de participação. Reveja e aceite ou recuse.',
        entityKind: 'booking',
        entityId: created.id,
      });
    });
    return this.getForUser(userId, createdId);
  }

  async listForRide(userId: string, rideId: string): Promise<Booking[]> {
    const ride = await this.prisma.ride.findUnique({
      where: { id: rideId },
      select: { driverId: true },
    });
    if (!ride) throw rideNotFound();
    const isDriver = ride.driverId === userId;
    const myAccepted = await this.prisma.booking.findFirst({
      where: { rideId, passengerId: userId, status: 'ACCEPTED' },
      select: { id: true },
    });
    if (!isDriver && !myAccepted) {
      throw new ApiException('FORBIDDEN', HttpStatus.FORBIDDEN, 'Só participantes aceites veem a lista de participantes.');
    }
    await this.expirePending(rideId);
    const bookings = await this.prisma.booking.findMany({
      where: { rideId },
      include: BOOKING_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
    return bookings.map((booking) => toBooking(booking, userId));
  }

  async getForUser(userId: string, bookingId: string): Promise<Booking> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: BOOKING_INCLUDE,
    });
    if (!booking || (booking.passengerId !== userId && booking.ride?.driverId !== userId)) {
      throw new ApiException('BOOKING_NOT_FOUND', HttpStatus.NOT_FOUND, 'Reserva não encontrada.');
    }
    return toBooking(booking, userId);
  }

  /**
   * Aceitação transacional (RN-RID-02): bloqueia a viagem, verifica a
   * capacidade por troço e grava aceite + nova versão de custos atomicamente.
   * O invólucro de idempotência fica no controller/serviço chamador.
   */
  async accept(driverId: string, bookingId: string): Promise<{
    booking: Booking;
    costVersion: number;
    costShareCents: number;
    currency: string;
  }> {
    const peek = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, rideId: true, ride: { select: { driverId: true } } },
    });
    if (!peek || peek.ride.driverId !== driverId) {
      throw new ApiException('BOOKING_NOT_FOUND', HttpStatus.NOT_FOUND, 'Reserva não encontrada.');
    }
    await this.expirePending(peek.rideId);

    return this.prisma.$transaction(async (tx) => {
      await lockRide(tx, peek.rideId);
      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: {
          boardStop: true,
          alightStop: true,
          ride: { include: { stops: { orderBy: { seq: 'asc' } } } },
        },
      });
      if (booking.status !== 'REQUESTED') {
        throw new ApiException('BOOKING_NOT_REQUESTED', HttpStatus.CONFLICT, 'Este pedido já não está pendente.');
      }
      const ride = booking.ride;
      if (ride.status !== 'SCHEDULED' || ride.departsAt.getTime() <= Date.now()) {
        throw new ApiException('RIDE_UNAVAILABLE', HttpStatus.CONFLICT, 'A viagem já não aceita reservas.');
      }
      const seqByStop = new Map(ride.stops.map((stop) => [stop.id, stop.seq]));
      const accepted = await tx.booking.findMany({
        where: { rideId: ride.id, status: 'ACCEPTED' },
        select: { boardStopId: true, alightStopId: true, seats: true },
      });
      const occupied = occupiedSeatsPerSegment(
        Math.max(0, ride.stops.length - 1),
        accepted.map((item) => ({
          boardSeq: seqByStop.get(item.boardStopId) ?? 0,
          alightSeq: seqByStop.get(item.alightStopId) ?? 0,
          seats: item.seats,
        })),
      );
      const boardSeq = seqByStop.get(booking.boardStopId) ?? 0;
      const alightSeq = seqByStop.get(booking.alightStopId) ?? 0;
      for (let seq = boardSeq; seq < alightSeq; seq += 1) {
        if ((occupied[seq] ?? 0) + booking.seats > ride.seatsTotal) {
          throw new ApiException('SEATS_UNAVAILABLE', HttpStatus.CONFLICT, 'Já não há lugares neste troço.');
        }
      }

      await tx.booking.update({ where: { id: bookingId }, data: { status: 'ACCEPTED' } });
      await this.notifications.create(tx, {
        userId: booking.passengerId,
        kind: 'booking_accepted',
        title: 'Pedido de boleia aceite',
        body: 'O condutor aceitou o seu pedido. Veja a quota e o ponto de recolha.',
        entityKind: 'booking',
        entityId: bookingId,
      });
      const context = await this.costs.contextForRide(tx, ride.id);
      const estimate = await this.costs.recompute(tx, context, driverId, 'booking_accepted');
      const share = estimate.shares.find((candidate) => candidate.bookingId === bookingId);
      const acceptedRow = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: BOOKING_INCLUDE,
      });
      return {
        booking: toBooking(acceptedRow, driverId),
        costVersion: estimate.version,
        costShareCents: share?.amountCents ?? 0,
        currency: ride.currency,
      };
    });
  }

  async reject(driverId: string, bookingId: string, reason?: string): Promise<Booking> {
    const peek = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: { passengerId: true, ride: { select: { driverId: true } } },
    });
    if (!peek || peek.ride.driverId !== driverId) {
      throw new ApiException('BOOKING_NOT_FOUND', HttpStatus.NOT_FOUND, 'Reserva não encontrada.');
    }
    const updated = await this.prisma.booking.updateMany({
      where: { id: bookingId, status: 'REQUESTED' },
      data: { status: 'REJECTED' },
    });
    if (updated.count === 0) {
      throw new ApiException('BOOKING_NOT_REQUESTED', HttpStatus.CONFLICT, 'Este pedido já não está pendente.');
    }
    void reason;
    await this.notifications.create(this.prisma, {
      userId: peek.passengerId,
      kind: 'booking_rejected',
      title: 'Pedido de boleia recusado',
      body: 'O condutor recusou o seu pedido nesta viagem.',
      entityKind: 'booking',
      entityId: bookingId,
    });
    return this.getForUser(driverId, bookingId);
  }

  async cancel(passengerId: string, bookingId: string, reason: string): Promise<Booking> {
    const peek = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: { id: true, rideId: true, passengerId: true },
    });
    if (!peek || peek.passengerId !== passengerId) {
      throw new ApiException('BOOKING_NOT_FOUND', HttpStatus.NOT_FOUND, 'Reserva não encontrada.');
    }

    await this.prisma.$transaction(async (tx) => {
      await lockRide(tx, peek.rideId);
      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { ride: { select: { driverId: true } } },
      });
      if (booking.status !== 'REQUESTED' && booking.status !== 'ACCEPTED') {
        throw new ApiException('BOOKING_NOT_CANCELLABLE', HttpStatus.CONFLICT, 'Este pedido já não pode ser cancelado.');
      }
      const wasAccepted = booking.status === 'ACCEPTED';
      await tx.booking.update({ where: { id: bookingId }, data: { status: 'CANCELLED' } });
      await tx.rideCancellation.create({
        data: { rideId: peek.rideId, bookingId, actorId: passengerId, reason },
      });
      await this.notifications.create(tx, {
        userId: booking.ride.driverId,
        kind: 'booking_cancelled',
        title: 'Reserva cancelada',
        body: 'Um passageiro cancelou a participação nesta viagem.',
        entityKind: 'booking',
        entityId: bookingId,
      });
      if (wasAccepted) {
        const context = await this.costs.contextForRide(tx, peek.rideId);
        await this.costs.recompute(tx, context, passengerId, 'booking_cancelled');
      }
    });
    return this.getForUser(passengerId, bookingId);
  }

  private async expirePending(rideId: string): Promise<void> {
    await this.prisma.booking.updateMany({
      where: { rideId, status: 'REQUESTED', expiresAt: { lte: new Date() } },
      data: { status: 'EXPIRED' },
    });
  }
}

function rideNotFound(): ApiException {
  return new ApiException('RIDE_NOT_FOUND', HttpStatus.NOT_FOUND, 'Viagem não encontrada.');
}
