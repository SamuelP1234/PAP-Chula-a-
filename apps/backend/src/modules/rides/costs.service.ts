import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { CostMethod } from '@chula/shared-types';
import type { CostPreviewInput } from '@chula/shared-validation';
import { PrismaService } from '../../database/prisma.service';
import { computeShares, type CostParticipant, type CostSegment } from './costs';

export interface RideCostContext {
  rideId: string;
  driverId: string;
  driverIncluded: boolean;
  consumptionL100Used: number;
  fuelPricePerLitre: number;
  globalTollsCents: number;
  method: CostMethod;
  stops: Array<{ id: string; seq: number; distanceFromPrevKm: unknown; tollCentsFromPrev: number }>;
  acceptedBookings: Array<{ id: string; passengerId: string; boardStopId: string; alightStopId: string; seats: number }>;
}

@Injectable()
export class CostsService {
  constructor(private readonly prisma: PrismaService) {}

  buildComputation(context: RideCostContext, overrides?: Partial<CostPreviewInput>) {
    const stops = [...context.stops].sort((a, b) => a.seq - b.seq);
    const seqByStop = new Map(stops.map((stop) => [stop.id, stop.seq]));
    const segments: CostSegment[] = stops.slice(1).map((stop) => ({
      seqFrom: stop.seq - 1,
      distanceKm: Number(stop.distanceFromPrevKm ?? 0),
      tollCents: stop.tollCentsFromPrev,
    }));

    const participants: CostParticipant[] = [];
    if (context.driverIncluded) {
      participants.push({
        userId: context.driverId,
        bookingId: null,
        isDriver: true,
        boardSeq: 0,
        alightSeq: stops.length - 1,
        seats: 1,
      });
    }
    for (const booking of context.acceptedBookings) {
      participants.push({
        userId: booking.passengerId,
        bookingId: booking.id,
        isDriver: false,
        boardSeq: seqByStop.get(booking.boardStopId) ?? 0,
        alightSeq: seqByStop.get(booking.alightStopId) ?? stops.length - 1,
        seats: booking.seats,
      });
    }

    return computeShares({
      segments,
      participants,
      consumptionL100: overrides?.consumptionL100Used ?? context.consumptionL100Used,
      pricePerLitreEur: overrides?.fuelPricePerLitre ?? context.fuelPricePerLitre,
      globalTollsCents: context.globalTollsCents,
      method: overrides?.method ?? context.method,
    });
  }

  /**
   * Cria a próxima versão de custos. O chamador deve bloquear a linha da
   * viagem na mesma transação (FOR UPDATE) para serializar versões.
   */
  async recompute(
    tx: Prisma.TransactionClient,
    context: RideCostContext,
    actorId: string,
    trigger: string,
  ) {
    const computation = this.buildComputation(context);
    const latest = await tx.costEstimate.findFirst({
      where: { rideId: context.rideId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const version = (latest?.version ?? 0) + 1;

    const stops = [...context.stops].sort((a, b) => a.seq - b.seq);
    const estimate = await tx.costEstimate.create({
      data: {
        rideId: context.rideId,
        version,
        method: context.method,
        totalCents: computation.totalCents,
        fuelCents: computation.fuelCents,
        tollsCents: computation.tollsCents,
        globalTollsCents: computation.globalTollsCents,
        assumptions: {
          trigger,
          consumptionL100Used: context.consumptionL100Used,
          fuelPricePerLitre: context.fuelPricePerLitre,
          driverIncluded: context.driverIncluded,
          residualCents: computation.residualCents,
          segments: stops.slice(1).map((stop) => ({
            seqFrom: stop.seq - 1,
            distanceKm: Number(stop.distanceFromPrevKm ?? 0),
            tollCentsFromPrev: stop.tollCentsFromPrev,
          })),
        } as Prisma.InputJsonValue,
        createdById: actorId,
      },
      include: { shares: true },
    });

    if (computation.shares.length > 0) {
      await tx.costShare.createMany({
        data: computation.shares.map((share) => ({
          estimateId: estimate.id,
          bookingId: share.bookingId,
          userId: share.userId,
          distanceKm: share.distanceKm.toFixed(2),
          amountCents: share.amountCents,
        })),
      });
    }
    return tx.costEstimate.findUniqueOrThrow({
      where: { id: estimate.id },
      include: { shares: true },
    });
  }

  async contextForRide(
    txOrPrisma: Prisma.TransactionClient | PrismaService,
    rideId: string,
  ): Promise<RideCostContext> {
    const ride = await txOrPrisma.ride.findUniqueOrThrow({
      where: { id: rideId },
      include: {
        stops: { orderBy: { seq: 'asc' } },
        bookings: { where: { status: 'ACCEPTED' } },
      },
    });
    return {
      rideId: ride.id,
      driverId: ride.driverId,
      driverIncluded: ride.driverIncluded,
      consumptionL100Used: Number(ride.consumptionL100Used),
      fuelPricePerLitre: Number(ride.fuelPricePerLitre),
      globalTollsCents: ride.globalTollsCents,
      method: ride.costMethod,
      stops: ride.stops,
      acceptedBookings: ride.bookings,
    };
  }
}
