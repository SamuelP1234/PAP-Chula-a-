import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Ride } from '@chula/shared-types';
import type {
  CostPreviewInput,
  RideCreateInput,
  RideSearch,
  RideUpdateInput,
} from '@chula/shared-validation';
import { ApiException } from '../../common/api-exception';
import { PrismaService } from '../../database/prisma.service';
import { RefuellingsService } from '../refuellings/refuellings.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { CostsService } from './costs.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  ROUTING_PROVIDER,
  RoutingUnavailableError,
  type RoutingProvider,
} from '../geo/routing.provider';
import { occupiedSeatsPerSegment } from './costs';
import { toRide, type RideRow } from './ride.mapper';

const RIDE_INCLUDE = {
  driver: { include: { profile: true } },
  vehicle: true,
  stops: { orderBy: { seq: 'asc' as const } },
  bookings: { where: { status: 'ACCEPTED' as const } },
} satisfies Prisma.RideInclude;

type Db = PrismaService | Prisma.TransactionClient;

@Injectable()
export class RidesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vehicles: VehiclesService,
    private readonly refuellings: RefuellingsService,
    private readonly costs: CostsService,
    private readonly notifications: NotificationsService,
    @Inject(ROUTING_PROVIDER) private readonly routing: RoutingProvider,
  ) {}

  async create(userId: string, input: RideCreateInput): Promise<Ride> {
    const vehicle = await this.vehicles.requireOwned(userId, input.vehicleId);
    this.assertStops(input.stops);
    const resolvedStops = await this.resolveStops(input.stops);

    let consumption = input.consumptionL100Used;
    if (consumption === undefined) {
      const summary = await this.refuellings.consumption(userId, vehicle.id, {});
      consumption = summary.effective.l100 ?? undefined;
    }
    if (consumption === undefined || consumption === null) {
      throw new ApiException(
        'CONSUMPTION_REQUIRED',
        HttpStatus.BAD_REQUEST,
        'Sem consumo calculado nem declarado para este veículo: indique consumptionL100Used ou registe abastecimentos completos.',
      );
    }

    const rideId = await this.prisma.$transaction(async (tx) => {
      const ride = await tx.ride.create({
        data: {
          driverId: userId,
          vehicleId: vehicle.id,
          departsAt: input.departsAt,
          seatsTotal: input.seatsTotal,
          driverIncluded: input.driverIncluded,
          notesPublic: input.notesPublic,
          fuelPricePerLitre: input.fuelPricePerLitre.toFixed(3),
          priceSourceText: input.priceSourceText,
          consumptionL100Used: Number(consumption).toFixed(2),
          costMethod: input.costMethod,
          globalTollsCents: input.globalTollsCents,
        },
      });
      await tx.rideStop.createMany({
        data: resolvedStops.map((stop, index) => ({
          rideId: ride.id,
          seq: index,
          kind: index === 0 ? 'origin' : index === resolvedStops.length - 1 ? 'destination' : 'stop',
          label: stop.label,
          exactAddress: stop.exactAddress,
          latitude: stop.latitude === undefined ? undefined : stop.latitude.toFixed(6),
          longitude: stop.longitude === undefined ? undefined : stop.longitude.toFixed(6),
          distanceFromPrevKm:
            index === 0 ? undefined : (stop.distanceFromPrevKm as number).toFixed(2),
          distanceSource: stop.distanceSource,
          tollCentsFromPrev: index === 0 ? 0 : stop.tollCentsFromPrev,
        })),
      });
      const context = await this.costs.contextForRide(tx, ride.id);
      await this.costs.recompute(tx, context, userId, 'ride_created');
      return ride.id;
    });

    return this.getById(userId, rideId);
  }

  async getById(userId: string, rideId: string): Promise<Ride> {
    const ride = await this.loadRide(this.prisma, rideId);
    const latest = await this.prisma.costEstimate.findFirst({
      where: { rideId },
      orderBy: { version: 'desc' },
      include: { shares: true },
    });
    return toRide(ride, { requesterId: userId, latestEstimate: latest });
  }

  async search(userId: string, query: RideSearch): Promise<Ride[]> {
    const now = new Date();
    const dayStart = query.date ? startOfUtcDay(query.date) : null;
    const dayEnd = dayStart ? new Date(dayStart.getTime() + 86_400_000) : null;
    const candidates = await this.prisma.ride.findMany({
      where: {
        status: 'SCHEDULED',
        departsAt: dayStart ? { gte: dayStart, lt: dayEnd as Date } : { gt: now },
      },
      include: RIDE_INCLUDE,
      orderBy: { departsAt: 'asc' },
      take: 200,
    });

    const matched: Ride[] = [];
    for (const ride of candidates) {
      const stops = [...ride.stops].sort((a, b) => a.seq - b.seq);
      const originSeq = findStop(stops, query.origin, 'first');
      const destinationSeq =
        originSeq === null ? null : findStop(stops, query.destination, 'lastAfter', originSeq);
      if ((query.origin && originSeq === null) || (query.destination && destinationSeq === null)) {
        continue;
      }
      const fromSeq = originSeq ?? 0;
      const toSeq = destinationSeq ?? stops.length - 1;
      const stopSeq = new Map(stops.map((stop) => [stop.id, stop.seq]));
      const occupied = occupiedSeatsPerSegment(
        stops.length - 1,
        ride.bookings.map((booking) => ({
          boardSeq: stopSeq.get(booking.boardStopId) ?? 0,
          alightSeq: stopSeq.get(booking.alightStopId) ?? 0,
          seats: booking.seats,
        })),
      );
      const enoughSeats = occupied
        .slice(fromSeq, toSeq)
        .every((count) => ride.seatsTotal - count >= query.seats);
      if (!enoughSeats) continue;

      const latest = await this.prisma.costEstimate.findFirst({
        where: { rideId: ride.id },
        orderBy: { version: 'desc' },
        include: { shares: true },
      });
      matched.push(toRide(ride, { requesterId: userId, latestEstimate: latest }));
    }

    const offset = parseOffset(query.cursor);
    return matched.slice(offset, offset + query.limit);
  }

  async mine(userId: string): Promise<{ driving: Ride[]; riding: Ride[] }> {
    const drivingRows = await this.prisma.ride.findMany({
      where: { driverId: userId },
      include: RIDE_INCLUDE,
      orderBy: { departsAt: 'desc' },
    });
    const myBookings = await this.prisma.booking.findMany({
      where: { passengerId: userId },
      select: { rideId: true },
    });
    const ridingRows = await this.prisma.ride.findMany({
      where: { id: { in: [...new Set(myBookings.map((booking) => booking.rideId))] } },
      include: RIDE_INCLUDE,
      orderBy: { departsAt: 'desc' },
    });

    const mapAll = async (rows: typeof drivingRows): Promise<Ride[]> =>
      Promise.all(
        rows.map(async (ride) => {
          const latest = await this.prisma.costEstimate.findFirst({
            where: { rideId: ride.id },
            orderBy: { version: 'desc' },
            include: { shares: true },
          });
          return toRide(ride, { requesterId: userId, latestEstimate: latest });
        }),
      );
    return { driving: await mapAll(drivingRows), riding: await mapAll(ridingRows) };
  }

  async update(userId: string, rideId: string, input: RideUpdateInput): Promise<Ride> {
    const existing = await this.loadRide(this.prisma, rideId);
    if (existing.driverId !== userId) {
      throw forbiddenRide();
    }
    if (input.stops) this.assertStops(input.stops);
    const resolvedStops = input.stops ? await this.resolveStops(input.stops) : undefined;
    if (input.departsAt && input.departsAt.getTime() <= Date.now()) {
      throw new ApiException('DEPARTURE_IN_PAST', HttpStatus.BAD_REQUEST, 'A partida tem de ser no futuro.');
    }

    await this.prisma.$transaction(async (tx) => {
      await lockRide(tx, rideId);
      const ride = await tx.ride.findUniqueOrThrow({ where: { id: rideId } });
      if (ride.status !== 'SCHEDULED') {
        throw new ApiException('RIDE_CANCELLED', HttpStatus.CONFLICT, 'Viagem cancelada não pode ser editada.');
      }
      const bookingsCount = await tx.booking.count({ where: { rideId } });
      const acceptedCount = await tx.booking.count({
        where: { rideId, status: 'ACCEPTED' },
      });
      const costFields = [
        input.seatsTotal !== undefined,
        input.driverIncluded !== undefined,
        input.fuelPricePerLitre !== undefined,
        input.consumptionL100Used !== undefined,
        input.costMethod !== undefined,
        input.globalTollsCents !== undefined,
        input.stops !== undefined,
      ].some(Boolean);
      if (acceptedCount > 0 && costFields) {
        throw new ApiException(
          'COST_LOCKED_BY_ACCEPTED',
          HttpStatus.CONFLICT,
          'Com reservas aceites só se pode alterar horário/notas; custos e paragens estão bloqueados (RN-CST-04).',
        );
      }
      if (input.stops && bookingsCount > 0) {
        throw new ApiException(
          'STOPS_LOCKED_BY_BOOKINGS',
          HttpStatus.CONFLICT,
          'Com pedidos registados não se podem substituir as paragens.',
        );
      }

      await tx.ride.update({
        where: { id: rideId },
        data: {
          ...(input.departsAt !== undefined ? { departsAt: input.departsAt } : {}),
          ...(input.seatsTotal !== undefined ? { seatsTotal: input.seatsTotal } : {}),
          ...(input.driverIncluded !== undefined ? { driverIncluded: input.driverIncluded } : {}),
          ...(input.notesPublic !== undefined ? { notesPublic: input.notesPublic } : {}),
          ...(input.fuelPricePerLitre !== undefined
            ? { fuelPricePerLitre: input.fuelPricePerLitre.toFixed(3) }
            : {}),
          ...(input.priceSourceText !== undefined ? { priceSourceText: input.priceSourceText } : {}),
          ...(input.consumptionL100Used !== undefined
            ? { consumptionL100Used: input.consumptionL100Used.toFixed(2) }
            : {}),
          ...(input.costMethod !== undefined ? { costMethod: input.costMethod } : {}),
          ...(input.globalTollsCents !== undefined ? { globalTollsCents: input.globalTollsCents } : {}),
        },
      });

      if (resolvedStops) {
        await tx.rideStop.deleteMany({ where: { rideId } });
        await tx.rideStop.createMany({
          data: resolvedStops.map((stop, index) => ({
            rideId,
            seq: index,
            kind: index === 0 ? 'origin' : index === resolvedStops.length - 1 ? 'destination' : 'stop',
            label: stop.label,
            exactAddress: stop.exactAddress,
            latitude: stop.latitude === undefined ? undefined : stop.latitude.toFixed(6),
            longitude: stop.longitude === undefined ? undefined : stop.longitude.toFixed(6),
            distanceFromPrevKm:
              index === 0 ? undefined : (stop.distanceFromPrevKm as number).toFixed(2),
            distanceSource: stop.distanceSource,
            tollCentsFromPrev: index === 0 ? 0 : stop.tollCentsFromPrev,
          })),
        });
      }

      if (costFields) {
        const context = await this.costs.contextForRide(tx, rideId);
        await this.costs.recompute(tx, context, userId, 'ride_updated');
      }
    });

    return this.getById(userId, rideId);
  }

  async cancel(userId: string, rideId: string, reason: string): Promise<Ride> {
    const existing = await this.loadRide(this.prisma, rideId);
    if (existing.driverId !== userId) throw forbiddenRide();

    await this.prisma.$transaction(async (tx) => {
      await lockRide(tx, rideId);
      const ride = await tx.ride.findUniqueOrThrow({ where: { id: rideId } });
      if (ride.status === 'CANCELLED') {
        throw new ApiException('RIDE_CANCELLED', HttpStatus.CONFLICT, 'A viagem já está cancelada.');
      }
      if (ride.departsAt.getTime() <= Date.now()) {
        throw new ApiException('RIDE_DEPARTED', HttpStatus.CONFLICT, 'A viagem já partiu; só um ADMIN pode atuar, com motivo auditado.');
      }
      await tx.ride.update({ where: { id: rideId }, data: { status: 'CANCELLED' } });
      await tx.rideCancellation.create({
        data: { rideId, actorId: userId, reason },
      });
      const context = await this.costs.contextForRide(tx, rideId);
      for (const accepted of context.acceptedBookings) {
        await this.notifications.create(tx, {
          userId: accepted.passengerId,
          kind: 'ride_cancelled',
          title: 'Viagem cancelada',
          body: 'O condutor cancelou esta viagem. Os pagamentos registados ficam no histórico.',
          entityKind: 'ride',
          entityId: rideId,
        });
      }
      await this.costs.recompute(tx, context, userId, 'ride_cancelled');
    });

    return this.getById(userId, rideId);
  }

  async previewCost(userId: string, rideId: string, input: CostPreviewInput) {
    const context = await this.costs.contextForRide(this.prisma, rideId);
    const seqByStop = new Map(context.stops.map((stop) => [stop.id, stop.seq]));
    const boardSeq = seqByStop.get(input.boardStopId);
    const alightSeq = seqByStop.get(input.alightStopId);
    if (boardSeq === undefined || alightSeq === undefined || boardSeq >= alightSeq) {
      throw new ApiException('INVALID_STOPS', HttpStatus.BAD_REQUEST, 'Paragens de embarque/desembarque inválidas para esta viagem.');
    }

    const alreadyAccepted = context.acceptedBookings.some(
      (booking) => booking.passengerId === userId,
    );
    const effectiveContext = alreadyAccepted
      ? context
      : {
          ...context,
          acceptedBookings: [
            ...context.acceptedBookings,
            {
              id: '__preview__',
              passengerId: userId === context.driverId ? '__preview_passenger__' : userId,
              boardStopId: input.boardStopId,
              alightStopId: input.alightStopId,
              seats: input.seats,
            },
          ],
        };
    const computation = this.costs.buildComputation(effectiveContext, input);
    const share = alreadyAccepted
      ? computation.shares.find(
          (candidate) => candidate.bookingId === context.acceptedBookings.find((b) => b.passengerId === userId)?.id,
        )
      : computation.shares.find((candidate) => candidate.bookingId === '__preview__');
    return {
      rideId,
      currency: 'EUR',
      method: input.method ?? context.method,
      totalCents: computation.totalCents,
      fuelCents: computation.fuelCents,
      tollsCents: computation.tollsCents,
      globalTollsCents: computation.globalTollsCents,
      amountCents: share?.amountCents ?? 0,
      distanceKm: share?.distanceKm ?? 0,
      persisted: false,
    };
  }

  /**
   * Resolve distâncias `routing` via ORS quando configurado; sem chave
   * mantém o comportamento honesto: 503 explicado, nunca distância inventada.
   */
  private async resolveStops<T extends RideCreateInput['stops'][number]>(stops: T[]): Promise<T[]> {
    const resolved = stops.map((stop) => ({ ...stop }));
    for (let index = 1; index < resolved.length; index += 1) {
      const stop = resolved[index]!;
      if (stop.distanceSource !== 'routing') continue;
      const previous = resolved[index - 1]!;
      if (
        stop.latitude === undefined ||
        stop.longitude === undefined ||
        previous.latitude === undefined ||
        previous.longitude === undefined
      ) {
        throw new ApiException(
          'ROUTING_COORDS_REQUIRED',
          HttpStatus.BAD_REQUEST,
          'Troços com routing precisam de latitude/longitude na paragem anterior e nesta.',
        );
      }
      if (!this.routing.isConfigured()) throw new RoutingUnavailableError();
      stop.distanceFromPrevKm = await this.routing.routeDistanceKm(
        { latitude: previous.latitude, longitude: previous.longitude },
        { latitude: stop.latitude, longitude: stop.longitude },
      );
    }
    return resolved;
  }

  async loadRide(db: Db, rideId: string): Promise<RideRow> {
    const ride = await db.ride.findUnique({ where: { id: rideId }, include: RIDE_INCLUDE });
    if (!ride) {
      throw new ApiException('RIDE_NOT_FOUND', HttpStatus.NOT_FOUND, 'Viagem não encontrada.');
    }
    return ride;
  }

  private assertStops(stops: RideCreateInput['stops']): void {
    for (let index = 1; index < stops.length; index += 1) {
      if (stops[index]!.label.trim().toLowerCase() === stops[index - 1]!.label.trim().toLowerCase()) {
        throw new ApiException('INVALID_STOPS', HttpStatus.BAD_REQUEST, 'Paragens consecutivas não podem ter o mesmo nome.');
      }
    }
  }
}

export async function lockRide(tx: Prisma.TransactionClient, rideId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM rides WHERE id = ${rideId}::uuid FOR UPDATE`;
}

export function forbiddenRide(): ApiException {
  return new ApiException('FORBIDDEN', HttpStatus.FORBIDDEN, 'Só o condutor pode fazer esta operação.');
}

function parseOffset(cursor: string | undefined): number {
  if (!cursor) return 0;
  const value = Number.parseInt(cursor, 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function findStop(
  stops: Array<{ label: string; seq: number }>,
  text: string | undefined,
  mode: 'first' | 'lastAfter',
  afterSeq?: number,
): number | null {
  if (!text) return mode === 'first' ? 0 : (stops.at(-1)?.seq ?? null);
  const needle = text.trim().toLowerCase();
  const matches = stops.filter(
    (stop) =>
      stop.label.toLowerCase().includes(needle) &&
      (mode !== 'lastAfter' || afterSeq === undefined || stop.seq > afterSeq),
  );
  if (matches.length === 0) return null;
  return mode === 'first' ? matches[0]!.seq : matches.at(-1)!.seq;
}
