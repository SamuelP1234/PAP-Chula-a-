import { describe, expect, it } from 'vitest';
import { computeShares, occupiedSeatsPerSegment } from './costs';

const driver = { userId: 'driver', bookingId: null, isDriver: true, seats: 1 };
const p1 = { userId: 'p1', bookingId: 'b1', isDriver: false, seats: 1 };
const p2 = { userId: 'p2', bookingId: 'b2', isDriver: false, seats: 1 };

// Nota: no exemplo B o Volume III escreve "8 L×1,80=14,40€ (7,20€/troço)",
// o que implica 4 L/100km nos 200 km; os testes usam 4 para reproduzir os
// valores finais publicados (P1=9,33; P2=5,73; C: 12,20 cada).
describe('custos por troço (Volume III, exemplos A/B/C)', () => {
  it('A: troço único proporcional com portagens — 35,40 € / 3', () => {
    const result = computeShares({
      segments: [{ seqFrom: 0, distanceKm: 200, tollCents: 1200 }],
      participants: [
        { ...driver, boardSeq: 0, alightSeq: 1 },
        { ...p1, boardSeq: 0, alightSeq: 1 },
        { ...p2, boardSeq: 0, alightSeq: 1 },
      ],
      consumptionL100: 6.5,
      pricePerLitreEur: 1.8,
      globalTollsCents: 0,
      method: 'proportional',
    });
    expect(result.fuelCents).toBe(2340);
    expect(result.totalCents).toBe(3540);
    expect(result.shares.map((share) => share.amountCents)).toEqual([1180, 1180, 1180]);
  });

  it('B: paragens com portagem no 2.º troço', () => {
    const result = computeShares({
      segments: [
        { seqFrom: 0, distanceKm: 100, tollCents: 0 },
        { seqFrom: 1, distanceKm: 100, tollCents: 1000 },
      ],
      participants: [
        { ...driver, boardSeq: 0, alightSeq: 2 },
        { ...p1, boardSeq: 0, alightSeq: 2 },
        { ...p2, boardSeq: 1, alightSeq: 2 },
      ],
      consumptionL100: 4,
      pricePerLitreEur: 1.8,
      globalTollsCents: 0,
      method: 'proportional',
    });
    expect(result.totalCents).toBe(2440);
    const byUser = Object.fromEntries(result.shares.map((share) => [share.userId, share.amountCents]));
    expect(byUser.p1).toBe(933);
    expect(byUser.p2).toBe(573);
    // Resíduo de arredondamento (+1¢) atribuído ao condutor (RN-CST-06).
    expect(byUser.driver).toBe(934);
    expect(result.shares.reduce((sum, share) => sum + share.amountCents, 0)).toBe(2440);
  });

  it('C: desistência de P2 recalcula troço 2 entre condutor e P1 (12,20 € cada)', () => {
    const result = computeShares({
      segments: [
        { seqFrom: 0, distanceKm: 100, tollCents: 0 },
        { seqFrom: 1, distanceKm: 100, tollCents: 1000 },
      ],
      participants: [
        { ...driver, boardSeq: 0, alightSeq: 2 },
        { ...p1, boardSeq: 0, alightSeq: 2 },
      ],
      consumptionL100: 4,
      pricePerLitreEur: 1.8,
      globalTollsCents: 0,
      method: 'proportional',
    });
    expect(result.shares.map((share) => share.amountCents)).toEqual([1220, 1220]);
  });

  it('condutor excluído: quotas só dos passageiros e soma = total', () => {
    const result = computeShares({
      segments: [{ seqFrom: 0, distanceKm: 100, tollCents: 0 }],
      participants: [{ ...p1, boardSeq: 0, alightSeq: 1 }],
      consumptionL100: 8,
      pricePerLitreEur: 1.8,
      globalTollsCents: 0,
      method: 'proportional',
    });
    expect(result.totalCents).toBe(1440);
    expect(result.shares[0]?.amountCents).toBe(1440);
  });

  it('igual: total dividido por participante', () => {
    const result = computeShares({
      segments: [{ seqFrom: 0, distanceKm: 100, tollCents: 200 }],
      participants: [
        { ...driver, boardSeq: 0, alightSeq: 1 },
        { ...p1, boardSeq: 0, alightSeq: 1 },
      ],
      consumptionL100: 8,
      pricePerLitreEur: 1.8,
      globalTollsCents: 0,
      method: 'equal',
    });
    expect(result.totalCents).toBe(1640);
    expect(result.shares.map((share) => share.amountCents)).toEqual([820, 820]);
  });

  it('ocupação por troço reutiliza lugares não sobrepostos', () => {
    expect(
      occupiedSeatsPerSegment(2, [
        { boardSeq: 0, alightSeq: 1, seats: 2 },
        { boardSeq: 1, alightSeq: 2, seats: 2 },
      ]),
    ).toEqual([2, 2]);
  });
});
