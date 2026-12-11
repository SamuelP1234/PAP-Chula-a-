import type {
  Booking as PrismaBooking,
  CostEstimate as PrismaCostEstimate,
  CostShare as PrismaCostShare,
  Ride as PrismaRide,
  RideStop as PrismaRideStop,
  User as PrismaUser,
  Vehicle as PrismaVehicle,
} from '@prisma/client';
import type { Booking, CostEstimateView, CostShareView, Ride, RideStop } from '@chula/shared-types';
import { occupiedSeatsPerSegment } from './costs';

export interface RideRelations {
  driver: PrismaUser & { profile: { displayName: string } | null };
  vehicle: PrismaVehicle;
  stops: PrismaRideStop[];
  bookings?: Array<
    PrismaBooking & {
      boardStop?: PrismaRideStop | null;
      alightStop?: PrismaRideStop | null;
      passenger?: (PrismaUser & { profile: { displayName: string } | null }) | null;
    }
  >;
}

export type RideRow = PrismaRide & RideRelations;

export function toCostShare(share: PrismaCostShare, driverId: string): CostShareView {
  return {
    userId: share.userId,
    bookingId: share.bookingId,
    isDriver: share.userId === driverId && share.bookingId === null,
    distanceKm: Number(share.distanceKm),
    amountCents: share.amountCents,
  };
}

export function toCostEstimate(
  estimate: PrismaCostEstimate & { shares: PrismaCostShare[] },
  driverId: string,
  currency: string,
): CostEstimateView {
  const shares = estimate.shares.map((share) => toCostShare(share, driverId));
  shares.sort((a, b) => Number(b.isDriver) - Number(a.isDriver));
  return {
    id: estimate.id,
    version: estimate.version,
    method: estimate.method,
    totalCents: estimate.totalCents,
    fuelCents: estimate.fuelCents,
    tollsCents: estimate.tollsCents,
    globalTollsCents: estimate.globalTollsCents,
    currency,
    assumptions: (estimate.assumptions ?? {}) as Record<string, unknown>,
    createdAt: estimate.createdAt.toISOString(),
    shares,
  };
}

export function toRideStop(stop: PrismaRideStop, exactVisible: boolean): RideStop {
  return {
    id: stop.id,
    seq: stop.seq,
    kind: stop.kind,
    label: stop.label,
    exactAddress: exactVisible ? stop.exactAddress : null,
    latitude: stop.latitude === null ? null : Number(stop.latitude),
    longitude: stop.longitude === null ? null : Number(stop.longitude),
    distanceFromPrevKm: stop.distanceFromPrevKm === null ? null : Number(stop.distanceFromPrevKm),
    distanceSource: stop.distanceSource,
    tollCentsFromPrev: stop.tollCentsFromPrev,
  };
}

export interface ToRideOptions {
  requesterId: string;
  latestEstimate?: (PrismaCostEstimate & { shares: PrismaCostShare[] }) | null;
}

export function toRide(ride: RideRow, options: ToRideOptions): Ride {
  const stops = [...ride.stops].sort((a, b) => a.seq - b.seq);
  const accepted = (ride.bookings ?? []).filter((booking) => booking.status === 'ACCEPTED');
  const stopSeq = new Map(stops.map((stop) => [stop.id, stop.seq]));
  const occupied = occupiedSeatsPerSegment(
    Math.max(0, stops.length - 1),
    accepted.map((booking) => ({
      boardSeq: stopSeq.get(booking.boardStopId) ?? 0,
      alightSeq: stopSeq.get(booking.alightStopId) ?? 0,
      seats: booking.seats,
    })),
  );
  const isDriver = ride.driverId === options.requesterId;
  const myAcceptedStops = new Set<string>();
  if (!isDriver) {
    for (const booking of accepted) {
      if (booking.passengerId === options.requesterId) {
        myAcceptedStops.add(booking.boardStopId);
        myAcceptedStops.add(booking.alightStopId);
      }
    }
  }

  const estimate = options.latestEstimate ?? null;
  const myShare = estimate
    ? (estimate.shares.find((share) => share.userId === options.requesterId)?.amountCents ?? null)
    : null;

  return {
    id: ride.id,
    driverId: ride.driverId,
    driverDisplayName: ride.driver.profile?.displayName ?? 'Condutor',
    vehicle: {
      id: ride.vehicle.id,
      brand: ride.vehicle.brand,
      model: ride.vehicle.model,
      type: ride.vehicle.type,
      fuelType: ride.vehicle.fuelType,
      plateMasked: ride.vehicle.plateMasked,
    },
    status: ride.status,
    departsAt: ride.departsAt.toISOString(),
    seatsTotal: ride.seatsTotal,
    driverIncluded: ride.driverIncluded,
    currency: ride.currency,
    notesPublic: ride.notesPublic,
    fuelPricePerLitre: Number(ride.fuelPricePerLitre),
    consumptionL100Used: Number(ride.consumptionL100Used),
    costMethod: ride.costMethod,
    stops: stops.map((stop) => toRideStop(stop, isDriver || myAcceptedStops.has(stop.id))),
    freeSeatsPerSegment: occupied.map((count) => Math.max(0, ride.seatsTotal - count)),
    latestEstimate: estimate ? toCostEstimate(estimate, ride.driverId, ride.currency) : null,
    myShareCents: myShare,
    createdAt: ride.createdAt.toISOString(),
    updatedAt: ride.updatedAt.toISOString(),
  };
}

export function toBooking(
  booking: PrismaBooking & {
    boardStop?: PrismaRideStop | null;
    alightStop?: PrismaRideStop | null;
    passenger?: (PrismaUser & { profile: { displayName: string } | null }) | null;
    ride?: { driverId: string } | null;
  },
  requesterId: string,
): Booking {
  const isDriver = booking.ride?.driverId === requesterId;
  const isPassenger = booking.passengerId === requesterId;
  return {
    id: booking.id,
    rideId: booking.rideId,
    passengerId: booking.passengerId,
    passengerDisplayName: booking.passenger?.profile?.displayName ?? 'Passageiro',
    boardStopId: booking.boardStopId,
    alightStopId: booking.alightStopId,
    boardLabel: booking.boardStop?.label ?? '',
    alightLabel: booking.alightStop?.label ?? '',
    boardExactAddress: isDriver || isPassenger ? (booking.boardStop?.exactAddress ?? null) : null,
    alightExactAddress: isDriver || isPassenger ? (booking.alightStop?.exactAddress ?? null) : null,
    seats: booking.seats,
    status: booking.status,
    message: booking.message,
    expiresAt: booking.expiresAt.toISOString(),
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
  };
}
