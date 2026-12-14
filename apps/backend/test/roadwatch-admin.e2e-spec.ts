import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type {
  AdminUserSummary,
  AuthResponse,
  DashboardRecommendation,
  DashboardSummary,
  Report,
  RoadEvent,
} from '@chula/shared-types';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import argon2 from 'argon2';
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

function tokenFrom(message: EmailMessage | undefined): string {
  const match = message?.text.match(/[?&]token=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error('Token não encontrado no e-mail de teste');
  return match[1];
}

interface Actor {
  token: string;
  id: string;
  email: string;
}

describe('API e2e — RoadWatch + Admin + Dashboard (S5)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: RecordingEmailProvider;
  const createdEmails: string[] = [];

  let reporter: Actor;
  let helper1: Actor;
  let helper2: Actor;
  let helper3: Actor;
  let support: Actor;
  let admin: Actor;
  let eventId = '';

  const api = () => request(app.getHttpServer());
  const auth = (actor: Actor) => ({ Authorization: `Bearer ${actor.token}` });

  async function actorFor(suffix: string, verify = true): Promise<Actor> {
    const target = `e2e-s5-${suffix}-${Date.now()}@chula.local`;
    createdEmails.push(target);
    await api()
      .post('/api/v1/auth/register')
      .send({ email: target, password: PASSWORD, displayName: `S5 ${suffix} Teste` })
      .expect(202);
    if (verify) {
      await api()
        .post('/api/v1/auth/verify-email')
        .send({ token: tokenFrom(email.lastTo(target)) })
        .expect(200);
    }
    const login = await api()
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD })
      .expect(verify ? 200 : 403);
    if (!verify) return { token: '', id: '', email: target };
    const body = login.body as AuthResponse;
    return { token: body.accessToken, id: body.user.id, email: target };
  }


  async function actorForDb(suffix: string, role: 'SUPORTE' | 'ADMIN'): Promise<Actor> {
    const target = `e2e-s5-${suffix}-${Date.now()}@chula.local`;
    createdEmails.push(target);
    const passwordHash = await argon2.hash(PASSWORD, { type: argon2.argon2id });
    const user = await prisma.user.create({
      data: {
        email: target,
        passwordHash,
        role,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            displayName: `S5 ${suffix} Teste`,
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
    const body = login.body as AuthResponse;
    return { token: body.accessToken, id: user.id, email: target };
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

    reporter = await actorFor('reporter');
    helper1 = await actorFor('helper1');
    helper2 = await actorFor('helper2');
    helper3 = await actorFor('helper3');
    // SUPORTE/ADMIN via BD (como no seed): evita o limite público de
    // registo (5/min) sem o desativar em código de produção.
    support = await actorForDb('support', 'SUPORTE');
    admin = await actorForDb('admin', 'ADMIN');
  });

  afterAll(async () => {
    if (!app) return;
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await app.close();
  });

  const portoEvent = {
    type: 'OBSTRUCTION',
    label: 'Saída do Porto',
    description: 'Faixa da direita bloqueada',
    latitude: 41.1579,
    longitude: -8.6291,
  };

  it('cria alerta com TTL 24h; duplicado a <100m é 409; autor ausente da lista pública', async () => {
    const created = await api()
      .post('/api/v1/road-events')
      .set(auth(reporter))
      .send(portoEvent)
      .expect(201);
    const event = created.body as RoadEvent;
    eventId = event.id;
    expect(event.status).toBe('ACTIVE');
    expect(event.reporterId).toBe(reporter.id);
    const ttlHours =
      (new Date(event.expiresAt).getTime() - new Date(event.createdAt).getTime()) / 3_600_000;
    expect(Math.round(ttlHours)).toBe(24);

    const duplicate = await api()
      .post('/api/v1/road-events')
      .set(auth(helper1))
      .send({ ...portoEvent, latitude: 41.1582, longitude: -8.6293 })
      .expect(409);
    expect(duplicate.body).toMatchObject({ code: 'PossibleDuplicate', details: { existingId: eventId } });

    const traffic = await api()
      .post('/api/v1/road-events')
      .set(auth(helper1))
      .send({ type: 'HEAVY_TRAFFIC', latitude: 41.2, longitude: -8.7 })
      .expect(201);
    const trafficHours =
      (new Date((traffic.body as RoadEvent).expiresAt).getTime() -
        new Date((traffic.body as RoadEvent).createdAt).getTime()) /
      3_600_000;
    expect(Math.round(trafficHours)).toBe(4);

    const list = await api()
      .get('/api/v1/road-events?lat=41.1579&lng=-8.6291&radiusKm=10')
      .set(auth(helper2))
      .expect(200);
    const events = list.body as RoadEvent[];
    const mine = events.find((item) => item.id === eventId);
    expect(mine).toBeDefined();
    expect(mine?.reporterId).toBeUndefined();
  });

  it('confirmações únicas; resolução do autor; 3 resoluções distintas resolvem', async () => {
    await api()
      .post(`/api/v1/road-events/${eventId}/feedback`)
      .set(auth(reporter))
      .send({ kind: 'confirm' })
      .expect(403);

    const confirmed = await api()
      .post(`/api/v1/road-events/${eventId}/feedback`)
      .set(auth(helper1))
      .send({ kind: 'confirm' })
      .expect(201);
    expect(confirmed.body).toMatchObject({ confirmCount: 1 });

    await api()
      .post(`/api/v1/road-events/${eventId}/feedback`)
      .set(auth(helper1))
      .send({ kind: 'confirm' })
      .expect(409);

    // Dois resolves não bastam; o terceiro resolve.
    await api().post(`/api/v1/road-events/${eventId}/feedback`).set(auth(helper1)).send({ kind: 'resolve' }).expect(201);
    const afterTwo = await api()
      .post(`/api/v1/road-events/${eventId}/feedback`)
      .set(auth(helper2))
      .send({ kind: 'resolve' })
      .expect(201);
    expect(afterTwo.body).toMatchObject({ status: 'ACTIVE', resolveCount: 2 });

    const afterThree = await api()
      .post(`/api/v1/road-events/${eventId}/feedback`)
      .set(auth(helper3))
      .send({ kind: 'resolve' })
      .expect(201);
    expect(afterThree.body).toMatchObject({ status: 'RESOLVED', resolveCount: 3 });

    const list = await api()
      .get('/api/v1/road-events?lat=41.1579&lng=-8.6291&radiusKm=10')
      .set(auth(helper1))
      .expect(200);
    expect((list.body as RoadEvent[]).some((item) => item.id === eventId)).toBe(false);
  });

  it('denúncia → SUPORTE resolve uphold e remove o alerta, com auditoria', async () => {
    const created = await api()
      .post('/api/v1/road-events')
      .set(auth(helper1))
      .send({ type: 'DANGER', label: 'Perigo teste', latitude: 38.7223, longitude: -9.1393 })
      .expect(201);
    const targetId = (created.body as RoadEvent).id;

    const report = await api()
      .post('/api/v1/reports')
      .set(auth(helper2))
      .send({ targetKind: 'road_event', targetId, reason: 'Foto enganadora, já não há perigo' })
      .expect(201);
    const reportId = (report.body as Report).id;

    const listed = await api().get('/api/v1/admin/reports?status=OPEN').set(auth(support)).expect(200);
    expect((listed.body as Report[]).map((item) => item.id)).toContain(reportId);

    await api()
      .post(`/api/v1/admin/reports/${reportId}/resolve`)
      .set(auth(support))
      .send({ outcome: 'uphold', note: 'Confirmado no local pela equipa' })
      .expect(201);

    const detail = await api().get(`/api/v1/road-events/${targetId}`).set(auth(admin)).expect(200);
    expect(detail.body).toMatchObject({ status: 'REMOVED' });

    const logs = await prisma.adminAuditLog.findMany({ where: { targetId: reportId } });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ action: 'report_upheld', adminId: support.id });
  });

  it('papéis: SUPORTE não suspende (403), ADMIN suspende e revoga; pesquisa mascarada', async () => {
    await api()
      .post(`/api/v1/admin/users/${helper3.id}/suspend`)
      .set(auth(support))
      .send({ reason: 'Teste de permissão' })
      .expect(403);

    const masked = await api()
      .get(`/api/v1/admin/users?q=${encodeURIComponent(helper3.email)}`)
      .set(auth(support))
      .expect(200);
    const [maskedUser] = masked.body as AdminUserSummary[];
    expect(maskedUser?.email).not.toContain(helper3.email.split('@')[0]);
    expect(maskedUser?.email).toContain('@');
    expect(maskedUser?.displayName).not.toContain('Teste');

    await api()
      .post(`/api/v1/admin/users/${helper3.id}/suspend`)
      .set(auth(admin))
      .send({ reason: 'Abuso repetido de alertas' })
      .expect(201);

    // Sessões revogadas de imediato: o token deixa de ser aceite (401).
    await api().get('/api/v1/users/me').set(auth(helper3)).expect(401);

    await api()
      .post(`/api/v1/admin/users/${helper3.id}/reactivate`)
      .set(auth(admin))
      .send({ reason: 'Situação esclarecida' })
      .expect(201);

    const stats = await api().get('/api/v1/admin/stats').set(auth(admin)).expect(200);
    expect(stats.body).toMatchObject({ usersTotal: expect.any(Number) });
    await api().get('/api/v1/admin/stats').set(auth(support)).expect(403);

    const logs = await api().get('/api/v1/admin/audit-logs').set(auth(admin)).expect(200);
    expect((logs.body as Array<{ action: string }>).some((log) => log.action === 'user_suspended')).toBe(true);
    await api().get('/api/v1/admin/audit-logs').set(auth(support)).expect(403);
  });

  it('dashboard: resumo do mês e recomendações explicáveis com dados reais', async () => {
    // Veículo + documentos a expirar/vencidos + consumo com 3 amostras em subida.
    const vehicle = await api()
      .post('/api/v1/vehicles')
      .set(auth(reporter))
      .send({
        type: 'car',
        brand: 'Teste',
        model: 'Dashboard',
        year: 2021,
        fuelType: 'diesel',
        plate: 'DB-00-TT',
        odometerKm: 60_000,
      })
      .expect(201);
    const vehicleId = (vehicle.body as { id: string }).id;
    const at = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString();

    await api()
      .post(`/api/v1/vehicles/${vehicleId}/documents`)
      .set(auth(reporter))
      .send({ type: 'IPO', dueDate: at(5), alertDays: 30 })
      .expect(201);
    await api()
      .post(`/api/v1/vehicles/${vehicleId}/expenses`)
      .set(auth(reporter))
      .send({ category: 'tolls', amountCents: 1234, occurredAt: at(0) })
      .expect(201);

    const fills: Array<[number, number, number, boolean]> = [
      [10_000, 5000, 1.25, true],
      [10_600, 3000, 1.25, true],
      [11_200, 3000, 1.25, true],
      [11_800, 6000, 2.0, true],
    ];
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    let expectedRefuellingCents = 0;
    let hoursAgo = 96;
    for (const [km, cents, price, full] of fills) {
      const occurredAt = new Date(Date.now() - hoursAgo * 3_600_000);
      hoursAgo -= 24;
      if (occurredAt >= monthStart) expectedRefuellingCents += cents;
      await api()
        .post(`/api/v1/vehicles/${vehicleId}/refuellings`)
        .set(auth(reporter))
        .send({
          occurredAt: occurredAt.toISOString(),
          fuelType: 'diesel',
          totalCents: cents,
          pricePerLitreEur: price,
          odometerKm: km,
          isFullTank: full,
          sourceOfPrice: 'declared',
        })
        .expect(201);
    }

    const summary = await api().get('/api/v1/dashboard/summary').set(auth(reporter)).expect(200);
    const body = summary.body as DashboardSummary;
    // expensesCents exclui as de combustível automáticas (contadas em refuellingCents).
    expect(body.expensesCents).toBe(1234);
    expect(body.expensesByCategory).toMatchObject({ tolls: 1234 });
    expect(body.refuellingCents).toBe(expectedRefuellingCents);
    expect(body.vehicles[0]?.consumptionSource).toBe('computed');

    const recommendations = (
      await api().get('/api/v1/dashboard/recommendations').set(auth(reporter)).expect(200)
    ).body as DashboardRecommendation[];
    expect(recommendations.map((item) => item.kind)).toContain('document_expiring');
    expect(recommendations.map((item) => item.kind)).toContain('consumption_up');
    const consumptionHint = recommendations.find((item) => item.kind === 'consumption_up');
    expect(consumptionHint?.details.latestL100).toBeCloseTo(5, 1);
  });
});
