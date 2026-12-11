import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type {
  AppNotification,
  AuthResponse,
  Booking,
  FavoritesList,
  PriceAlert,
  Ride,
} from '@chula/shared-types';
import request from 'supertest';
import argon2 from 'argon2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/database/prisma.service';
import { PriceAlertsService } from '../src/modules/fuel/favorites.service';

const PASSWORD = 'ChulaDemo2027!';

interface Actor {
  token: string;
  id: string;
  email: string;
}

describe('API e2e — favoritos, alertas, PDF, exportação/eliminação (S6)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdEmails: string[] = [];
  let driver: Actor;
  let passenger: Actor;
  let victim: Actor;
  let rideId = '';
  let bookingId = '';
  let stationId = '';
  let baseUrl = '';

  const api = () => request(app.getHttpServer());
  const auth = (actor: Actor) => ({ Authorization: `Bearer ${actor.token}` });

  async function actorForDb(suffix: string): Promise<Actor> {
    const target = `e2e-extras-${suffix}-${Date.now()}@chula.local`;
    createdEmails.push(target);
    const passwordHash = await argon2.hash(PASSWORD, { type: argon2.argon2id });
    const user = await prisma.user.create({
      data: {
        email: target,
        passwordHash,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            displayName: `Extras ${suffix}`,
            locale: 'pt-PT',
            theme: 'system',
            timezone: 'Europe/Lisbon',
          },
        },
      },
    });
    const login = await api()
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD })
      .expect(200);
    return { token: (login.body as AuthResponse).accessToken, id: user.id, email: target };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    const httpServer = app.getHttpServer() as import('node:http').Server;
    if (!httpServer.listening) await new Promise<void>((resolvePromise) => httpServer.listen(0, resolvePromise));
    const address = httpServer.address();
    if (typeof address !== 'object' || address === null) throw new Error('Sem porta de teste');
    baseUrl = `http://127.0.0.1:${address.port}`;

    driver = await actorForDb('driver');
    passenger = await actorForDb('passenger');
    victim = await actorForDb('victim');

    const station = await prisma.fuelStation.create({
      data: {
        source: 'DEMO',
        externalId: 'e2e-alert-station',
        name: 'DEMO — Posto Alertas (teste)',
        brand: 'DEMO',
        latitude: '41.157900',
        longitude: '-8.629100',
        prices: {
          create: {
            fuelType: 'diesel',
            fuelLabel: 'DEMO Gasóleo',
            pricePerLitre: '1.600',
            source: 'DEMO',
            isDemo: true,
            fetchedAt: new Date(),
          },
        },
      },
    });
    stationId = station.id;

    const vehicle = await api()
      .post('/api/v1/vehicles')
      .set(auth(driver))
      .send({
        type: 'car',
        brand: 'Teste',
        model: 'Extras',
        year: 2022,
        fuelType: 'diesel',
        plate: 'EX-00-TT',
        odometerKm: 1000,
        consumptionL100Declared: 5,
      })
      .expect(201);

    const ride = await api()
      .post('/api/v1/rides')
      .set(auth(driver))
      .send({
        vehicleId: (vehicle.body as { id: string }).id,
        departsAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
        seatsTotal: 2,
        fuelPricePerLitre: 1.8,
        consumptionL100Used: 5,
        stops: [
          { label: 'Origem Extras', exactAddress: 'Rua Exata 1' },
          { label: 'Destino Extras', distanceFromPrevKm: 50 },
        ],
      })
      .expect(201);
    rideId = (ride.body as Ride).id;
    const stops = (ride.body as Ride).stops.map((stop) => stop.id);

    const booking = await api()
      .post(`/api/v1/rides/${rideId}/bookings/requests`)
      .set(auth(passenger))
      .send({ boardStopId: stops[0], alightStopId: stops[1], seats: 1 })
      .expect(201);
    bookingId = (booking.body as Booking).id;
    await api()
      .post(`/api/v1/bookings/${bookingId}/accept`)
      .set(auth(driver))
      .set('Idempotency-Key', `extras-accept-${Date.now()}`)
      .expect(200);
  });

  afterAll(async () => {
    if (!app) return;
    await prisma.fuelStation.deleteMany({ where: { externalId: 'e2e-alert-station' } });
    // A vítima foi anonimizada: o e-mail já não é o original.
    await prisma.user.deleteMany({
      where: { OR: [{ email: { in: createdEmails } }, { email: { startsWith: 'deleted-' } }] },
    });
    await app.close();
  });

  it('favoritos de posto e viagem: adicionar, listar, remover', async () => {
    await api()
      .post('/api/v1/favorites')
      .set(auth(passenger))
      .send({ targetKind: 'station', targetId: stationId })
      .expect(201);
    await api()
      .post('/api/v1/favorites')
      .set(auth(passenger))
      .send({ targetKind: 'station', targetId: stationId })
      .expect(201);
    await api()
      .post('/api/v1/favorites')
      .set(auth(passenger))
      .send({ targetKind: 'ride', targetId: rideId })
      .expect(201);
    await api()
      .post('/api/v1/favorites')
      .set(auth(passenger))
      .send({ targetKind: 'station', targetId: '00000000-0000-4000-8000-000000000099' })
      .expect(404);

    const list = (await api().get('/api/v1/favorites').set(auth(passenger)).expect(200))
      .body as FavoritesList;
    expect(list.stations.map((station) => station.id)).toEqual([stationId]);
    expect(list.rides.map((ride) => ride.id)).toEqual([rideId]);

    await api().delete(`/api/v1/favorites/station/${stationId}`).set(auth(passenger)).expect(204);
    const after = (await api().get('/api/v1/favorites').set(auth(passenger)).expect(200))
      .body as FavoritesList;
    expect(after.stations).toHaveLength(0);
    expect(after.rides).toHaveLength(1);
  });

  it('alerta de preço: avaliação notifica 1× (throttle 24h) e respeita o limiar', async () => {
    const alert = await api()
      .post('/api/v1/price-alerts')
      .set(auth(passenger))
      .send({ stationId, fuelType: 'diesel', thresholdPerLitre: 1.7 })
      .expect(201);
    expect(alert.body).toMatchObject({ fuelType: 'diesel', thresholdPerLitre: 1.7, active: true, currentPricePerLitre: 1.6 });

    const alerts = app.get(PriceAlertsService);
    expect(await alerts.evaluateAll()).toBe(1);
    expect(await alerts.evaluateAll()).toBe(0);

    const inbox = (await api().get('/api/v1/notifications').set(auth(passenger)).expect(200))
      .body as AppNotification[];
    expect(inbox.filter((item) => item.kind === 'price_alert')).toHaveLength(1);

    const patched = await api()
      .patch(`/api/v1/price-alerts/${(alert.body as PriceAlert).id}`)
      .set(auth(passenger))
      .send({ active: false })
      .expect(200);
    expect(patched.body).toMatchObject({ active: false });

    await api()
      .delete(`/api/v1/price-alerts/${(alert.body as PriceAlert).id}`)
      .set(auth(driver))
      .expect(404);
  });

  it('PDF do resumo: participantes recebem %PDF; terceiros 403', async () => {
    async function fetchPdf(actor: Actor): Promise<{ status: number; contentType: string; text: string }> {
      const response = await fetch(`${baseUrl}/api/v1/rides/${rideId}/payments/summary.pdf`, {
        headers: auth(actor),
      });
      const buffer = Buffer.from(await response.arrayBuffer());
      return {
        status: response.status,
        contentType: response.headers.get('content-type') ?? '',
        text: buffer.toString('latin1'),
      };
    }

    const asDriver = await fetchPdf(driver);
    expect(asDriver.status).toBe(200);
    expect(asDriver.contentType).toContain('application/pdf');
    expect(asDriver.text.startsWith('%PDF-1.4')).toBe(true);
    expect(asDriver.text).toContain('Resumo da viagem');
    expect(asDriver.text).toContain('EUR');

    const asPassenger = await fetchPdf(passenger);
    expect(asPassenger.text.startsWith('%PDF')).toBe(true);

    await api().get(`/api/v1/rides/${rideId}/payments/summary.pdf`).set(auth(victim)).expect(403);
  });

  it('exportação só do próprio, sem hash de palavra-passe', async () => {
    const exported = await api().get('/api/v1/users/me/export').set(auth(passenger)).expect(200);
    expect(exported.body).toMatchObject({ formato: 'chula-ai-data-export/v1' });
    const serialized = JSON.stringify(exported.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).toContain(passenger.email);
    expect(serialized).toContain(bookingId);
  });

  it('eliminação: confirmação, anonimização e fim da autenticação', async () => {
    const vehicle = await api()
      .post('/api/v1/vehicles')
      .set(auth(victim))
      .send({
        type: 'car',
        brand: 'Teste',
        model: 'Vítima',
        year: 2020,
        fuelType: 'diesel',
        plate: 'VT-99-TT',
        odometerKm: 100,
      })
      .expect(201);
    const ride = await api()
      .post('/api/v1/rides')
      .set(auth(victim))
      .send({
        vehicleId: (vehicle.body as { id: string }).id,
        departsAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
        seatsTotal: 1,
        fuelPricePerLitre: 1.8,
        consumptionL100Used: 5,
        stops: [
          { label: 'Origem Vitima', exactAddress: 'Rua Secreta 9' },
          { label: 'Destino Vitima', distanceFromPrevKm: 10 },
        ],
      })
      .expect(201);
    const victimRideId = (ride.body as Ride).id;

    await api()
      .delete('/api/v1/users/me')
      .set(auth(victim))
      .send({ password: 'errada', confirmation: 'ELIMINAR' })
      .expect(403);

    await api()
      .delete('/api/v1/users/me')
      .set(auth(victim))
      .send({ password: PASSWORD, confirmation: 'ELIMINAR' })
      .expect(204);

    await api().get('/api/v1/users/me').set(auth(victim)).expect(401);
    await api()
      .post('/api/v1/auth/login')
      .send({ email: victim.email, password: PASSWORD })
      .expect(401);

    const anonymized = await prisma.user.findUniqueOrThrow({
      where: { id: victim.id },
      include: { profile: true },
    });
    expect(anonymized.status).toBe('DELETED');
    expect(anonymized.email).not.toBe(victim.email);
    expect(anonymized.profile?.displayName).toBe('Utilizador eliminado');
    const vehicleAfter = await prisma.vehicle.findUniqueOrThrow({ where: { id: (vehicle.body as { id: string }).id } });
    expect(vehicleAfter.plate).toBe('ANONIMIZADO');
    const stopAfter = await prisma.rideStop.findFirstOrThrow({ where: { rideId: victimRideId, seq: 0 } });
    expect(stopAfter.exactAddress).toBeNull();
  });

  it('lembrete de pagamento: 1×/24h e só com saldo em falta', async () => {
    const reminded = await api().post(`/api/v1/bookings/${bookingId}/remind`).set(auth(driver)).expect(200);
    expect(reminded.body).toMatchObject({ notified: true });
    await api().post(`/api/v1/bookings/${bookingId}/remind`).set(auth(driver)).expect(429);
    await api().post(`/api/v1/bookings/${bookingId}/remind`).set(auth(passenger)).expect(404);
  });

  it('linha do tempo só mostra eventos do próprio utilizador', async () => {
    const timeline = await api().get('/api/v1/users/me/activity').set(auth(passenger)).expect(200);
    const items = timeline.body as Array<{ kind: string; id: string }>;
    expect(items.some((item) => item.kind === 'booking' && item.id === bookingId)).toBe(true);
    const bookingsOnly = await api().get('/api/v1/users/me/activity?type=booking').set(auth(passenger)).expect(200);
    expect((bookingsOnly.body as Array<{ kind: string }>).every((item) => item.kind === 'booking')).toBe(true);
  });
});
