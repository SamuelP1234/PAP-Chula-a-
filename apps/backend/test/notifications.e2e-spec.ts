import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type {
  AppNotification,
  AuthResponse,
  Booking,
  NotificationPref,
  Ride,
} from '@chula/shared-types';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/database/prisma.service';

const PASSWORD = 'ChulaDemo2027!';

interface Actor {
  token: string;
  id: string;
  email: string;
}

describe('API e2e — notificações', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdEmails: string[] = [];
  let driver: Actor;
  let passenger: Actor;
  let bookingId = '';

  const api = () => request(app.getHttpServer());
  const auth = (actor: Actor) => ({ Authorization: `Bearer ${actor.token}` });

  async function actorForDb(suffix: string): Promise<Actor> {
    const target = `e2e-notif-${suffix}-${Date.now()}@chula.local`;
    createdEmails.push(target);
    const passwordHash = await argon2.hash(PASSWORD, { type: argon2.argon2id });
    const user = await prisma.user.create({
      data: {
        email: target,
        passwordHash,
        emailVerifiedAt: new Date(),
        profile: {
          create: { displayName: `Notif ${suffix}`, locale: 'pt-PT', theme: 'system', timezone: 'Europe/Lisbon' },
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

    driver = await actorForDb('driver');
    passenger = await actorForDb('passenger');
  });

  afterAll(async () => {
    if (!app) return;
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await app.close();
  });

  it('pedido notifica o condutor, aceite notifica o passageiro; leitura e prefs funcionam', async () => {
    const vehicle = await api()
      .post('/api/v1/vehicles')
      .set(auth(driver))
      .send({
        type: 'car',
        brand: 'Teste',
        model: 'Notif',
        year: 2022,
        fuelType: 'diesel',
        plate: 'NF-00-TT',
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
          { label: 'Origem Notif' },
          { label: 'Destino Notif', distanceFromPrevKm: 50 },
        ],
      })
      .expect(201);
    const rideBody = ride.body as Ride;
    const stops = rideBody.stops.map((stop) => stop.id);

    const booking = await api()
      .post(`/api/v1/rides/${rideBody.id}/bookings/requests`)
      .set(auth(passenger))
      .send({ boardStopId: stops[0], alightStopId: stops[1], seats: 1 })
      .expect(201);
    bookingId = (booking.body as Booking).id;

    const driverInbox = (await api().get('/api/v1/notifications').set(auth(driver)).expect(200))
      .body as AppNotification[];
    expect(driverInbox.some((item) => item.kind === 'booking_requested')).toBe(true);

    const passengerInboxBefore = (await api().get('/api/v1/notifications').set(auth(passenger)).expect(200))
      .body as AppNotification[];
    expect(passengerInboxBefore.some((item) => item.kind === 'booking_accepted')).toBe(false);

    await api()
      .post(`/api/v1/bookings/${bookingId}/accept`)
      .set(auth(driver))
      .set('Idempotency-Key', `notif-accept-${Date.now()}`)
      .expect(200);

    const passengerInbox = (await api().get('/api/v1/notifications?unread=true').set(auth(passenger)).expect(200))
      .body as AppNotification[];
    const accepted = passengerInbox.find((item) => item.kind === 'booking_accepted');
    expect(accepted).toBeDefined();

    await api().post(`/api/v1/notifications/${accepted!.id}/read`).set(auth(driver)).expect(404);
    const read = await api().post(`/api/v1/notifications/${accepted!.id}/read`).set(auth(passenger)).expect(201);
    expect((read.body as AppNotification).readAt).not.toBeNull();

    const unreadAfter = (await api().get('/api/v1/notifications?unread=true').set(auth(passenger)).expect(200))
      .body as AppNotification[];
    expect(unreadAfter.some((item) => item.id === accepted!.id)).toBe(false);

    const prefs = (await api().get('/api/v1/notifications/prefs').set(auth(passenger)).expect(200))
      .body as NotificationPref[];
    expect(prefs).toHaveLength(5);

    const updated = (await api()
      .post('/api/v1/notifications/prefs')
      .set(auth(passenger))
      .send({ category: 'payment', pushEnabled: false })
      .expect(201)) as { body: NotificationPref[] };
    expect(updated.body.find((pref) => pref.category === 'payment')).toMatchObject({
      pushEnabled: false,
      emailEnabled: true,
    });

    await api()
      .post('/api/v1/notifications/push-tokens')
      .set(auth(passenger))
      .send({ token: 'ExponentPushToken[test-notif]', platform: 'ios' })
      .expect(204);
    expect(await prisma.pushToken.count({ where: { userId: passenger.id } })).toBe(1);
  });
});
