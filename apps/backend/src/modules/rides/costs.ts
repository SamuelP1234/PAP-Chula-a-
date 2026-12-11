import type { CostMethod } from '@chula/shared-types';

/**
 * Cálculo puro de quotas (RN-CST-01…06, exemplos A/B/C do Volume III).
 * Dinheiro em cêntimos inteiros no resultado; cálculos intermédios exatos
 * (fração) e arredondamento final por quota, com resíduo atribuído ao
 * condutor (ou, sem condutor nas quotas, ao maior passageiro).
 */
export interface CostSegment {
  seqFrom: number;
  distanceKm: number;
  tollCents: number;
}

export interface CostParticipant {
  userId: string;
  bookingId: string | null;
  isDriver: boolean;
  boardSeq: number;
  alightSeq: number;
  seats: number;
}

export interface ComputedShare {
  userId: string;
  bookingId: string | null;
  isDriver: boolean;
  distanceKm: number;
  amountCents: number;
}

export interface CostComputation {
  fuelCents: number;
  tollsCents: number;
  globalTollsCents: number;
  totalCents: number;
  residualCents: number;
  shares: ComputedShare[];
}

export function computeShares(input: {
  segments: CostSegment[];
  participants: CostParticipant[];
  consumptionL100: number;
  pricePerLitreEur: number;
  globalTollsCents: number;
  method: CostMethod;
}): CostComputation {
  const fuelExactBySegment = input.segments.map(
    (segment) => (segment.distanceKm / 100) * input.consumptionL100 * input.pricePerLitreEur * 100,
  );
  const segmentTolls = input.segments.reduce((sum, segment) => sum + segment.tollCents, 0);
  const fuelCents = Math.round(fuelExactBySegment.reduce((sum, value) => sum + value, 0));
  const totalCents = fuelCents + segmentTolls + input.globalTollsCents;

  const exactByIndex = new Map<number, number>();
  const distanceByIndex = new Map<number, number>();
  input.participants.forEach((participant, index) => {
    exactByIndex.set(index, 0);
    distanceByIndex.set(index, 0);
  });

  if (input.method === 'proportional') {
    input.segments.forEach((segment, segmentIndex) => {
      const segmentCost = fuelExactBySegment[segmentIndex]! + segment.tollCents;
      const occupants: Array<{ index: number; weight: number }> = [];
      input.participants.forEach((participant, index) => {
        if (participant.boardSeq <= segment.seqFrom && participant.alightSeq >= segment.seqFrom + 1) {
          occupants.push({ index, weight: participant.seats });
          distanceByIndex.set(
            index,
            (distanceByIndex.get(index) ?? 0) + segment.distanceKm,
          );
        }
      });
      const totalWeight = occupants.reduce((sum, occupant) => sum + occupant.weight, 0);
      if (totalWeight <= 0) return;
      for (const occupant of occupants) {
        exactByIndex.set(
          occupant.index,
          (exactByIndex.get(occupant.index) ?? 0) + (segmentCost * occupant.weight) / totalWeight,
        );
      }
    });

    // Portagens globais: rateadas por km-participante ponderado por lugares.
    if (input.globalTollsCents > 0) {
      const weights = input.participants.map(
        (participant, index) =>
          participant.seats * (distanceByIndex.get(index) ?? 0),
      );
      const totalWeight = weights.reduce((sum, value) => sum + value, 0);
      if (totalWeight > 0) {
        weights.forEach((weight, index) => {
          exactByIndex.set(
            index,
            (exactByIndex.get(index) ?? 0) + (input.globalTollsCents * weight) / totalWeight,
          );
        });
      }
    }
  } else {
    const units = input.participants.length;
    input.participants.forEach((participant, index) => {
      const distance = input.segments
        .filter(
          (segment) =>
            participant.boardSeq <= segment.seqFrom && participant.alightSeq >= segment.seqFrom + 1,
        )
        .reduce((sum, segment) => sum + segment.distanceKm, 0);
      distanceByIndex.set(index, distance);
      exactByIndex.set(index, units === 0 ? 0 : totalCents / units);
    });
  }

  const shares: ComputedShare[] = input.participants.map((participant, index) => ({
    userId: participant.userId,
    bookingId: participant.bookingId,
    isDriver: participant.isDriver,
    distanceKm: Math.round((distanceByIndex.get(index) ?? 0) * 100) / 100,
    amountCents: Math.round(exactByIndex.get(index) ?? 0),
  }));

  let residualCents = totalCents - shares.reduce((sum, share) => sum + share.amountCents, 0);
  if (residualCents !== 0 && shares.length > 0) {
    const driverIndex = shares.findIndex((share) => share.isDriver);
    const targetIndex =
      driverIndex >= 0
        ? driverIndex
        : shares.reduce(
            (best, share, index) =>
              share.amountCents > shares[best]!.amountCents ? index : best,
            0,
          );
    shares[targetIndex]!.amountCents += residualCents;
    residualCents = 0;
  }

  return {
    fuelCents,
    tollsCents: segmentTolls,
    globalTollsCents: input.globalTollsCents,
    totalCents,
    residualCents,
    shares,
  };
}

/** Lugares ocupados por troço a partir das reservas aceites. */
export function occupiedSeatsPerSegment(
  segmentCount: number,
  accepted: Array<{ boardSeq: number; alightSeq: number; seats: number }>,
): number[] {
  const occupied = Array.from({ length: segmentCount }, () => 0);
  for (const booking of accepted) {
    for (let seq = booking.boardSeq; seq < booking.alightSeq; seq += 1) {
      if (seq >= 0 && seq < segmentCount) occupied[seq] = occupied[seq]! + booking.seats;
    }
  }
  return occupied;
}
