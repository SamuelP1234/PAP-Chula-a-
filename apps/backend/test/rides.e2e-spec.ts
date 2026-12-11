import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type {
  AuthResponse,
  Booking,
  BookingBalance,
  CostEstimateView,
  Payment,
  Ride,
  Vehicle,
} from '@chula/shared-types';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/database/prisma.service';
import { EmailProvider, type EmailMessage } from '../src/modules/notifications/email/email.provider';

class RecordingEmailProvider extends EmailProvider {
  readonly messages: EmailMessage[] = [];

  async send(message: EmailMessage): Promise<void> {
    this.messages.push(message);
  }

  lastTo(to: string): EmailMessage | undefined {
    return [...this.messages].reverse().find((message) => message.to === to);
  }
}

const PASSWORD = 'ChulaDemo2027!';
const DAY_MS = 86_400_000;
const departsAt = new Date(Date.now() + 3 * DAY_MS).toISOString();
const today = new Date().toISOString();

function tokenFrom(message: EmailMessage | undefined): string {
  const match = message?.text.match(/[?&]token=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error('Token não encontrado no e-mail de teste');
  return match[1];
}

interface Actor {
  token: string;
  email: string;
}

describe('API e2e — CarPool (viagens, quotas, pagamentos)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: RecordingEmailProvider;
  const createdEmails: string[] = [];

  let driver: Actor;
  let p1: Actor;
  let p2: Actor;
  let outsider: Actor;
  let rideId = '';
  let stopIds: string[] = [];
  let booking1Id = '';
  let booking2Id = '';

  const api = () => request(app.getHttpServer());
  const auth = (actor: Actor) => ({ Authorization: `Bearer ${actor.token}` });

  async function actorFor(suffix: string): Promise<Actor> {
    const target = `e2e-rides-${suffix}-${Date.now()}@chula.local`;
    createdEmails.push(target);
    await api()
      .post('/api/v1/auth/register')
      .send({ email: target, password: PASSWORD, displayName: `Rides ${suffix}` })
      .expect(202);
    await api()
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFrom(email.lastTo(target)) })
      .expect(200);
    const login = await api()
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD })
      .expect(200);
    return { token: (login.body as AuthResponse).accessToken, email: target };
  }

  function ridePayload(vehicleId: string, seatsTotal = 2) {
    return {
      vehicleId,
      departsAt,
      seatsTotal,
      driverIncluded: true,
      fuelPricePerLitre: 1.8,
      consumptionL100Used: 4,
      costMethod: 'proportional',
      globalTollsCents: 0,
      stops: [
        { label: 'Origem Teste', exactAddress: 'Rua da Origem 1 (exata)' },
        { label: 'Paragem A', exactAddress: 'Rua de A 2 (exata)', distanceFromPrevKm: 100, tollCentsFromPrev: 0 },
        { label: 'Destino Teste', exactAddress: 'Av. do Destino 3 (exata)', distanceFromPrevKm: 100, tollCentsFromPrev: 1000 },
      ],
    };
  }

  async function requestBooking(actor: Actor, ride: string, board: string, alight: string): Promise<Booking> {
    const response = await api()
      .post(`/api/v1/rides/${ride}/bookings/requests`)
      .set(auth(actor))
      .send({ boardStopId: board, alightStopId: alight, seats: 1 })
      .expect(201);
    return response.body as Booking;
  }

  function accept(bookingId: string, key: string) {
    return api()
      .post(`/api/v1/bookings/${bookingId}/accept`)
      .set(auth(driver))
      .set('Idempotency-Key', key);
  }

  beforeAll(async () => {
    email = new RecordingEmailProvider();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailProvider)
      .useValue(email)
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    driver = await actorFor('driver');
    p1 = await actorFor('p1');
    p2 = await actorFor('p2');
    outsider = await actorFor('outsider');

    const vehicleResponse = await api()
      .post('/api/v1/vehicles')
      .set(auth(driver))
      .send({
        type: 'car',
        brand: 'Teste',
        model: 'CarPool',
        year: 2022,
        fuelType: 'diesel',
        plate: 'CP-00-TT',
        odometerKm: 10_000,
        consumptionL100Declared: 5,
      })
      .expect(201);
    const vehicleId = (vehicleResponse.body as Vehicle).id;

    const rideResponse = await api()
      .post('/api/v1/rides')
      .set(auth(driver))
      .send(ridePayload(vehicleId))
      .expect(201);
    const ride = rideResponse.body as Ride;
    rideId = ride.id;
    stopIds = ride.stops.map((stop) => stop.id);
    expect(ride.latestEstimate?.version).toBe(1);
    expect(ride.latestEstimate?.totalCents).toBe(2440);
    expect(ride.freeSeatsPerSegment).toEqual([2, 2]);
  });

  afterAll(async () => {
    if (!app) return;
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await app.close();
  });

  it('pesquisa encontra a viagem; recolha exata escondida de terceiros', async () => {
    const search = await api()
      .get('/api/v1/rides?origin=Origem&destination=Destino')
      .set(auth(p1))
      .expect(200);
    expect((search.body as Ride[]).map((ride) => ride.id)).toContain(rideId);

    const detail = await api().get(`/api/v1/rides/${rideId}`).set(auth(outsider)).expect(200);
    const body = detail.body as Ride;
    expect(body.stops.every((stop) => stop.exactAddress === null)).toBe(true);
    expect(body.driverDisplayName).toBeTruthy();
    expect((body as unknown as Record<string, unknown>).driverEmail).toBeUndefined();

    await api().get(`/api/v1/rides/${rideId}/bookings`).set(auth(outsider)).expect(403);
  });

  it('pedidos: condutor não pede, duplicado é recusado, aceitação exige idempotência', async () => {
    await api()
      .post(`/api/v1/rides/${rideId}/bookings/requests`)
      .set(auth(driver))
      .send({ boardStopId: stopIds[0], alightStopId: stopIds[2], seats: 1 })
      .expect(409);

    const b1 = await requestBooking(p1, rideId, stopIds[0]!, stopIds[2]!);
    booking1Id = b1.id;
    await api()
      .post(`/api/v1/rides/${rideId}/bookings/requests`)
      .set(auth(p1))
      .send({ boardStopId: stopIds[0], alightStopId: stopIds[2], seats: 1 })
      .expect(409);

    const b2 = await requestBooking(p2, rideId, stopIds[1]!, stopIds[2]!);
    booking2Id = b2.id;

    await api().post(`/api/v1/bookings/${booking1Id}/accept`).set(auth(driver)).expect(400);

    const first = await accept(booking1Id, `accept-b1-${Date.now()}`).expect(200);
    expect(first.body).toMatchObject({ status: 'ACCEPTED', costVersion: 2, costShareCents: 1220 });

    const costs = await api()
      .get(`/api/v1/rides/${rideId}/costs?history=true`)
      .set(auth(driver))
      .expect(200);
    expect(costs.body).toHaveLength(2);

    const second = await accept(booking2Id, `accept-b2-${Date.now()}`).expect(200);
    expect(second.body).toMatchObject({ status: 'ACCEPTED', costVersion: 3, costShareCents: 573 });

    const latest = (await api().get(`/api/v1/rides/${rideId}/costs`).set(auth(driver)).expect(200))
      .body as CostEstimateView[];
    const byBooking = Object.fromEntries(
      latest[0]!.shares.filter((share) => share.bookingId).map((share) => [share.bookingId, share.amountCents]),
    );
    expect(byBooking[booking1Id]).toBe(933);
    expect(byBooking[booking2Id]).toBe(573);
    expect(latest[0]!.shares.find((share) => share.isDriver)?.amountCents).toBe(934);

    // P1 (aceite) vê a morada exata do seu embarque/desembarque.
    const p1View = (await api().get(`/api/v1/rides/${rideId}`).set(auth(p1)).expect(200)).body as Ride;
    expect(p1View.stops[0]?.exactAddress).toContain('Rua da Origem');
    expect(p1View.stops[2]?.exactAddress).toContain('Av. do Destino');
    expect(p1View.freeSeatsPerSegment).toEqual([1, 0]);

  });

  it('pagamentos: declara → parcial de P1 e confirmação de P2; IBAN é recusado', async () => {
    const booking1 = booking1Id;
    const booking2 = booking2Id;

    await api()
      .post('/api/v1/payments')
      .set(auth(p1))
      .set('Idempotency-Key', `pay-iban-${Date.now()}`)
      .send({ bookingId: booking1, method: 'transfer', amountCents: 933, declaredAt: today, note: 'IBAN PT50 1234 5678 9012 3456 7890 1' })
      .expect(400);

    await api()
      .post('/api/v1/payments')
      .set(auth(p1))
      .send({ bookingId: booking1, method: 'mb_way', amountCents: 933, declaredAt: today })
      .expect(400);

    const declareKey = `pay-p1-${Date.now()}`;
    const declared = await api()
      .post('/api/v1/payments')
      .set(auth(p1))
      .set('Idempotency-Key', declareKey)
      .send({ bookingId: booking1, method: 'mb_way', amountCents: 933, declaredAt: today })
      .expect(201);
    const payment1 = declared.body as Payment;
    expect(payment1.status).toBe('DECLARED');

    const replay = await api()
      .post('/api/v1/payments')
      .set(auth(p1))
      .set('Idempotency-Key', declareKey)
      .send({ bookingId: booking1, method: 'mb_way', amountCents: 933, declaredAt: today })
      .expect(201);
    expect((replay.body as Payment).id).toBe(payment1.id);

    const partial = await api()
      .post(`/api/v1/payments/${payment1.id}/partial`)
      .set(auth(driver))
      .send({ amountCents: 400 })
      .expect(201);
    expect(partial.body).toMatchObject({ status: 'PARTIAL', confirmedCents: 400 });

    const midBalance = (
      await api().get(`/api/v1/bookings/${booking1}/balance`).set(auth(p1)).expect(200)
    ).body as BookingBalance;
    expect(midBalance).toMatchObject({ expectedCents: 933, receivedCents: 400, outstandingCents: 533, state: 'PARTIAL' });

    await api()
      .post(`/api/v1/payments/${payment1.id}/confirm`)
      .set(auth(driver))
      .set('Idempotency-Key', `confirm-p1-${Date.now()}`)
      .expect(200);

    const paidBalance = (
      await api().get(`/api/v1/bookings/${booking1}/balance`).set(auth(driver)).expect(200)
    ).body as BookingBalance;
    expect(paidBalance).toMatchObject({ receivedCents: 933, outstandingCents: 0, state: 'PAID' });

    const declared2 = await api()
      .post('/api/v1/payments')
      .set(auth(p2))
      .set('Idempotency-Key', `pay-p2-${Date.now()}`)
      .send({ bookingId: booking2, method: 'money', amountCents: 573, declaredAt: today })
      .expect(201);
    await api()
      .post(`/api/v1/payments/${(declared2.body as Payment).id}/confirm`)
      .set(auth(driver))
      .set('Idempotency-Key', `confirm-p2-${Date.now()}`)
      .expect(200);
    const balance2 = (
      await api().get(`/api/v1/bookings/${booking2}/balance`).set(auth(p2)).expect(200)
    ).body as BookingBalance;
    expect(balance2.state).toBe('PAID');
  });

  it('correção auditada de pagamento e valor acima do esperado exige justificação', async () => {
    const booking2 = booking2Id;
    void booking1Id;

    await api()
      .post('/api/v1/payments')
      .set(auth(p2))
      .set('Idempotency-Key', `pay-over-${Date.now()}`)
      .send({ bookingId: booking2, method: 'money', amountCents: 600, declaredAt: today })
      .expect(400);

    const declared = await api()
      .post('/api/v1/payments')
      .set(auth(p2))
      .set('Idempotency-Key', `pay-correct-${Date.now()}`)
      .send({ bookingId: booking2, method: 'money', amountCents: 600, declaredAt: today, justification: 'Gorjeta combinada' })
      .expect(201);
    const payment = declared.body as Payment;

    await api()
      .post(`/api/v1/payments/${payment.id}/reject`)
      .set(auth(driver))
      .send({ reason: 'Valor não corresponde ao combinado' })
      .expect(201);

    const corrected = await api()
      .post(`/api/v1/payments/${payment.id}/correct`)
      .set(auth(p2))
      .send({ reason: 'Montante lido incorretamente', newAmountCents: 573 })
      .expect(201);
    expect(corrected.body).toMatchObject({ status: 'DECLARED', amountCents: 573 });
    expect(((corrected.body as Payment).events ?? []).map((event) => event.kind)).toEqual([
      'declared',
      'rejected',
      'corrected',
    ]);
  });

  it('edição bloqueada com aceites; desistência de P2 cria versão 4 (12,20 € para P1)', async () => {
    const booking1 = booking1Id;
    const booking2 = booking2Id;

    await api()
      .patch(`/api/v1/rides/${rideId}`)
      .set(auth(driver))
      .send({ fuelPricePerLitre: 2.0 })
      .expect(409);

    await api()
      .patch(`/api/v1/rides/${rideId}`)
      .set(auth(driver))
      .send({ notesPublic: 'Paragem adicional na saída A' })
      .expect(200);

    await api()
      .post(`/api/v1/bookings/${booking2}/cancel`)
      .set(auth(p2))
      .send({ reason: 'Mudança de planos' })
      .expect(201);

    const history = (await api().get(`/api/v1/rides/${rideId}/costs?history=true`).set(auth(driver)).expect(200))
      .body as CostEstimateView[];
    expect(history.map((estimate) => estimate.version)).toEqual([4, 3, 2, 1]);
    const p1Share = history[0]!.shares.find((share) => share.bookingId === booking1);
    expect(p1Share?.amountCents).toBe(1220);
    expect(history[0]!.shares.some((share) => share.bookingId === booking2)).toBe(false);
    // Versões antigas preservadas.
    expect(history[1]!.shares.find((share) => share.bookingId === booking2)?.amountCents).toBe(573);
  });

  it('concorrência: dois aceites em paralelo pelo último lugar ⇒ exatamente um', async () => {
    const vehicleResponse = await api()
      .post('/api/v1/vehicles')
      .set(auth(driver))
      .send({
        type: 'car',
        brand: 'Teste',
        model: 'Concorrência',
        year: 2023,
        fuelType: 'diesel',
        plate: 'CC-11-TT',
        odometerKm: 5000,
      })
      .expect(201);
    const vehicleId = (vehicleResponse.body as Vehicle).id;
    const rideResponse = await api()
      .post('/api/v1/rides')
      .set(auth(driver))
      .send(ridePayload(vehicleId, 1))
      .expect(201);
    const raceRide = rideResponse.body as Ride;
    const stops = raceRide.stops.map((stop) => stop.id);

    const a = await requestBooking(p1, raceRide.id, stops[0]!, stops[2]!);
    const b = await requestBooking(p2, raceRide.id, stops[0]!, stops[2]!);

    const results = await Promise.all([
      accept(a.id, `race-a-${Date.now()}`),
      accept(b.id, `race-b-${Date.now()}`),
    ]);
    const statuses = results.map((result) => result.status).sort();
    expect(statuses).toEqual([200, 409]);
    const loser = results.find((result) => result.status === 409);
    expect((loser?.body as { code?: string }).code).toBe('SEATS_UNAVAILABLE');

    const bookings = (await api().get(`/api/v1/rides/${raceRide.id}/bookings`).set(auth(driver)).expect(200))
      .body as Booking[];
    expect(bookings.filter((booking) => booking.status === 'ACCEPTED')).toHaveLength(1);

    // Cancelar a viagem corrida retira-a da pesquisa.
    await api()
      .post(`/api/v1/rides/${raceRide.id}/cancel`)
      .set(auth(driver))
      .send({ reason: 'Viagem de teste concluída' })
      .expect(201);
    const search = await api()
      .get('/api/v1/rides?origin=Origem&destination=Destino')
      .set(auth(p1))
      .expect(200);
    expect((search.body as Ride[]).map((ride) => ride.id)).not.toContain(raceRide.id);
  });

  it('prévia de custo sem persistir', async () => {
    const preview = await api()
      .post(`/api/v1/rides/${rideId}/cost-estimate/preview`)
      .set(auth(outsider))
      .send({ boardStopId: stopIds[0], alightStopId: stopIds[1], seats: 1 })
      .expect(201);
    expect(preview.body).toMatchObject({ persisted: false });
    expect(typeof preview.body.amountCents).toBe('number');

    const historyBefore = (await api().get(`/api/v1/rides/${rideId}/costs?history=true`).set(auth(driver)).expect(200))
      .body as CostEstimateView[];
    const versionBefore = historyBefore[0]!.version;
    await api()
      .post(`/api/v1/rides/${rideId}/cost-estimate/preview`)
      .set(auth(outsider))
      .send({ boardStopId: stopIds[0], alightStopId: stopIds[1], seats: 1 })
      .expect(201);
    const historyAfter = (await api().get(`/api/v1/rides/${rideId}/costs?history=true`).set(auth(driver)).expect(200))
      .body as CostEstimateView[];
    expect(historyAfter[0]!.version).toBe(versionBefore);
  });
});
