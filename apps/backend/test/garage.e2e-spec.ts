import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type {
  AuthResponse,
  ConsumptionSummary,
  ExpenseListResponse,
  Refuelling,
  Vehicle,
  VehicleDocument,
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

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

function tokenFrom(message: EmailMessage | undefined): string {
  const match = message?.text.match(/[?&]token=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error('Token não encontrado no e-mail de teste');
  return match[1];
}

describe('API e2e — garagem (S2)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: RecordingEmailProvider;
  const createdEmails: string[] = [];

  let tokenA = '';
  let tokenB = '';
  let vehicleAId = '';
  let vehicleBId = '';

  const api = () => request(app.getHttpServer());

  async function registerAndLogin(suffix: string): Promise<{ token: string; email: string }> {
    const target = `e2e-garagem-${suffix}-${Date.now()}@chula.local`;
    createdEmails.push(target);

    await api()
      .post('/api/v1/auth/register')
      .send({ email: target, password: PASSWORD, displayName: `Garagem ${suffix}` })
      .expect(202);
    await api()
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFrom(email.lastTo(target)) })
      .expect(200);
    const login = await api()
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD, deviceLabel: 'e2e-garagem' })
      .expect(200);
    return { token: (login.body as AuthResponse).accessToken, email: target };
  }

  function authed(token: string) {
    return { Authorization: `Bearer ${token}` };
  }

  function vehiclePayload(overrides: Record<string, unknown> = {}) {
    return {
      type: 'car',
      brand: 'Teste',
      model: 'S2',
      year: 2022,
      fuelType: 'gasoline_95',
      plate: 'AA-00-TT',
      odometerKm: 30_000,
      consumptionL100Declared: 6.1,
      ...overrides,
    };
  }

  async function addRefuelling(
    token: string,
    vehicleId: string,
    input: Record<string, unknown>,
  ): Promise<Refuelling> {
    const response = await api()
      .post(`/api/v1/vehicles/${vehicleId}/refuellings`)
      .set(authed(token))
      .send(input)
      .expect(201);
    return response.body as Refuelling;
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

    const a = await registerAndLogin('a');
    const b = await registerAndLogin('b');
    tokenA = a.token;
    tokenB = b.token;

    const vehicle = await api()
      .post('/api/v1/vehicles')
      .set(authed(tokenA))
      .send(vehiclePayload())
      .expect(201);
    vehicleAId = (vehicle.body as Vehicle).id;

    const vehicleB = await api()
      .post('/api/v1/vehicles')
      .set(authed(tokenB))
      .send(vehiclePayload({ plate: 'BB-11-TT' }))
      .expect(201);
    vehicleBId = (vehicleB.body as Vehicle).id;
  });

  afterAll(async () => {
    if (!app) return;
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await app.close();
  });

  it('cria veículo com matrícula mascarada e isola contas (404, não 403)', async () => {
    const own = await api()
      .get(`/api/v1/vehicles/${vehicleAId}`)
      .set(authed(tokenA))
      .expect(200);
    const body = own.body as Vehicle;
    expect(body.plate).toBe('AA-00-TT');
    expect(body.plateMasked).toBe('AA-**-TT');
    expect(body.isMain).toBe(false);

    await api()
      .get(`/api/v1/vehicles/${vehicleAId}`)
      .set(authed(tokenB))
      .expect(404);
    await api()
      .post(`/api/v1/vehicles/${vehicleAId}/refuellings`)
      .set(authed(tokenB))
      .send({
        occurredAt: new Date().toISOString(),
        fuelType: 'gasoline_95',
        totalCents: 1000,
        pricePerLitreEur: 1.8,
        odometerKm: 1000,
        isFullTank: true,
        sourceOfPrice: 'declared',
      })
      .expect(404);
  });

  it('marca principal, desativa e reativa veículos', async () => {
    await api()
      .post(`/api/v1/vehicles/${vehicleAId}/main`)
      .set(authed(tokenA))
      .expect(200);

    const second = await api()
      .post('/api/v1/vehicles')
      .set(authed(tokenA))
      .send(vehiclePayload({ plate: 'AA-22-TT', model: 'Segundo' }))
      .expect(201);
    const secondId = (second.body as Vehicle).id;

    const before = await api()
      .get('/api/v1/vehicles')
      .set(authed(tokenA))
      .expect(200);
    expect((before.body as Vehicle[])[0]?.id).toBe(vehicleAId);

    await api()
      .post(`/api/v1/vehicles/${secondId}/main`)
      .set(authed(tokenA))
      .expect(200);
    const after = await api()
      .get('/api/v1/vehicles')
      .set(authed(tokenA))
      .expect(200);
    expect((after.body as Vehicle[])[0]?.id).toBe(secondId);

    await api()
      .delete(`/api/v1/vehicles/${secondId}`)
      .set(authed(tokenA))
      .expect(204);
    await api()
      .get(`/api/v1/vehicles/${secondId}`)
      .set(authed(tokenA))
      .expect(404);

    const active = await api()
      .get('/api/v1/vehicles')
      .set(authed(tokenA))
      .expect(200);
    expect((active.body as Vehicle[]).map((item) => item.id)).not.toContain(secondId);

    const all = await api()
      .get('/api/v1/vehicles?includeInactive=true')
      .set(authed(tokenA))
      .expect(200);
    expect((all.body as Vehicle[]).find((item) => item.id === secondId)?.isActive).toBe(false);

    await api()
      .post(`/api/v1/vehicles/${secondId}/activate`)
      .set(authed(tokenA))
      .expect(200);
    await api()
      .get(`/api/v1/vehicles/${secondId}`)
      .set(authed(tokenA))
      .expect(200);
  });

  it('regista abastecimentos, rejeita odómetro decrescente e calcula consumo full-to-full', async () => {
    const first = await addRefuelling(tokenA, vehicleAId, {
      occurredAt: daysFromNow(-20),
      stationText: 'Posto A',
      fuelType: 'gasoline_95',
      totalCents: 7200,
      pricePerLitreEur: 1.8,
      odometerKm: 30_000,
      isFullTank: true,
      sourceOfPrice: 'declared',
    });
    expect(first.litres).toBe(40);

    await addRefuelling(tokenA, vehicleAId, {
      occurredAt: daysFromNow(-15),
      fuelType: 'gasoline_95',
      totalCents: 3600,
      pricePerLitreEur: 1.8,
      odometerKm: 30_300,
      isFullTank: false,
      sourceOfPrice: 'declared',
    });
    await addRefuelling(tokenA, vehicleAId, {
      occurredAt: daysFromNow(-10),
      fuelType: 'gasoline_95',
      totalCents: 7000,
      pricePerLitreEur: 1.75,
      odometerKm: 30_500,
      isFullTank: true,
      sourceOfPrice: 'declared',
    });

    const partial = await api()
      .get(`/api/v1/vehicles/${vehicleAId}/consumption`)
      .set(authed(tokenA))
      .expect(200);
    const consumption = partial.body as ConsumptionSummary;
    expect(consumption.insufficientData).toBe(false);
    expect(consumption.computed.sampleCount).toBe(1);
    expect(consumption.computed.averageL100).toBe(12);
    expect(consumption.samples[0]?.litres).toBe(60);

    await addRefuelling(tokenA, vehicleAId, {
      occurredAt: daysFromNow(-2),
      fuelType: 'gasoline_95',
      totalCents: 4375,
      pricePerLitreEur: 1.75,
      odometerKm: 30_900,
      isFullTank: true,
      sourceOfPrice: 'declared',
    });

    const weighted = await api()
      .get(`/api/v1/vehicles/${vehicleAId}/consumption`)
      .set(authed(tokenA))
      .expect(200);
    const summary = weighted.body as ConsumptionSummary;
    expect(summary.computed.sampleCount).toBe(2);
    expect(summary.computed.averageL100).toBe(9.44);
    expect(summary.computed.totalDistanceKm).toBe(900);
    expect(summary.computed.totalCostCents).toBe(14_975);

    await api()
      .post(`/api/v1/vehicles/${vehicleAId}/refuellings`)
      .set(authed(tokenA))
      .send({
        occurredAt: new Date().toISOString(),
        fuelType: 'gasoline_95',
        totalCents: 1000,
        pricePerLitreEur: 1.8,
        odometerKm: 30_100,
        isFullTank: false,
        sourceOfPrice: 'declared',
      })
      .expect(409);

    const vehicle = await api()
      .get(`/api/v1/vehicles/${vehicleAId}`)
      .set(authed(tokenA))
      .expect(200);
    expect((vehicle.body as Vehicle).odometerKm).toBe(30_900);
  });

  it('corrige abastecimento com auditoria e recalcula o consumo', async () => {
    const list = await api()
      .get(`/api/v1/vehicles/${vehicleAId}/refuellings`)
      .set(authed(tokenA))
      .expect(200);
    const items = list.body as Refuelling[];
    expect(items).toHaveLength(4);
    const partial = items.find((item) => item.odometerKm === 30_300);
    expect(partial).toBeDefined();

    const corrected = await api()
      .patch(`/api/v1/refuellings/${partial?.id}`)
      .set(authed(tokenA))
      .send({ reason: 'Valor lido incorretamente no talão', totalCents: 4500 })
      .expect(200);
    expect((corrected.body as Refuelling).litres).toBe(25);

    const corrections = await api()
      .get(`/api/v1/refuellings/${partial?.id}/corrections`)
      .set(authed(tokenA))
      .expect(200);
    expect(corrections.body).toHaveLength(1);
    expect(corrections.body[0]).toMatchObject({
      reason: 'Valor lido incorretamente no talão',
      previous: { totalCents: 3600, litres: 20 },
    });

    const summary = await api()
      .get(`/api/v1/vehicles/${vehicleAId}/consumption`)
      .set(authed(tokenA))
      .expect(200);
    expect((summary.body as ConsumptionSummary).computed.averageL100).toBe(10);
  });

  it('gere despesas com totais por período e categoria', async () => {
    const freshVehicle = await api()
      .post('/api/v1/vehicles')
      .set(authed(tokenA))
      .send(vehiclePayload({ plate: 'AA-77-TT', model: 'Despesas' }))
      .expect(201);
    const expensesVehicleId = (freshVehicle.body as Vehicle).id;
    const fuel = await api()
      .post(`/api/v1/vehicles/${expensesVehicleId}/expenses`)
      .set(authed(tokenA))
      .send({
        category: 'fuel',
        amountCents: 7000,
        occurredAt: daysFromNow(-5),
        note: 'Depósito',
      })
      .expect(201);
    const tolls = await api()
      .post(`/api/v1/vehicles/${expensesVehicleId}/expenses`)
      .set(authed(tokenA))
      .send({ category: 'tolls', amountCents: 1500, occurredAt: daysFromNow(-4) })
      .expect(201);

    const list = await api()
      .get(`/api/v1/vehicles/${expensesVehicleId}/expenses`)
      .set(authed(tokenA))
      .expect(200);
    const body = list.body as ExpenseListResponse;
    expect(body.data).toHaveLength(2);
    expect(body.totals.totalCents).toBe(8500);
    expect(body.totals.byCategory).toMatchObject({ fuel: 7000, tolls: 1500 });

    const filtered = await api()
      .get(`/api/v1/vehicles/${expensesVehicleId}/expenses?category=tolls`)
      .set(authed(tokenA))
      .expect(200);
    expect((filtered.body as ExpenseListResponse).data).toHaveLength(1);

    await api()
      .patch(`/api/v1/expenses/${(tolls.body as { id: string }).id}`)
      .set(authed(tokenA))
      .send({ amountCents: 2000 })
      .expect(200);
    const updated = await api()
      .get(`/api/v1/vehicles/${expensesVehicleId}/expenses`)
      .set(authed(tokenA))
      .expect(200);
    expect((updated.body as ExpenseListResponse).totals.totalCents).toBe(9000);

    await api()
      .delete(`/api/v1/expenses/${(fuel.body as { id: string }).id}`)
      .set(authed(tokenA))
      .expect(204);
    const after = await api()
      .get(`/api/v1/vehicles/${expensesVehicleId}/expenses`)
      .set(authed(tokenA))
      .expect(200);
    expect((after.body as ExpenseListResponse).totals.totalCents).toBe(2000);

    await api()
      .get(`/api/v1/vehicles/${expensesVehicleId}/expenses`)
      .set(authed(tokenB))
      .expect(404);
  });

  it('abastecimento cria despesa automática 1:1, propaga correções e elimina em conjunto', async () => {
    const fresh = await api()
      .post('/api/v1/vehicles')
      .set(authed(tokenA))
      .send(vehiclePayload({ plate: 'AA-88-TT', model: 'Ligação' }))
      .expect(201);
    const linkedVehicleId = (fresh.body as Vehicle).id;

    const refuelling = await addRefuelling(tokenA, linkedVehicleId, {
      occurredAt: daysFromNow(-3),
      stationText: 'Posto Ligação',
      fuelType: 'diesel',
      totalCents: 7200,
      pricePerLitreEur: 1.8,
      odometerKm: 31_000,
      isFullTank: true,
      sourceOfPrice: 'declared',
    });
    expect(refuelling.litres).toBe(40);

    const afterCreate = (await api()
      .get(`/api/v1/vehicles/${linkedVehicleId}/expenses`)
      .set(authed(tokenA))
      .expect(200)).body as ExpenseListResponse;
    expect(afterCreate.data).toHaveLength(1);
    expect(afterCreate.data[0]).toMatchObject({
      category: 'fuel',
      amountCents: 7200,
      refuellingId: refuelling.id,
    });
    const autoExpenseId = afterCreate.data[0]!.id;

    // Flexível: litros + preço => total calculado.
    const byLitres = await addRefuelling(tokenA, linkedVehicleId, {
      occurredAt: daysFromNow(-1),
      fuelType: 'diesel',
      pricePerLitreEur: 1.8,
      litres: 25,
      odometerKm: 31_400,
      isFullTank: false,
      sourceOfPrice: 'declared',
    });
    expect(byLitres.totalCents).toBe(4500);

    // Despesa automática não se edita/elimina diretamente.
    await api().patch(`/api/v1/expenses/${autoExpenseId}`).set(authed(tokenA)).send({ amountCents: 1 }).expect(409);
    await api().delete(`/api/v1/expenses/${autoExpenseId}`).set(authed(tokenA)).expect(409);

    // Correção do abastecimento propaga para a despesa.
    await api()
      .patch(`/api/v1/refuellings/${refuelling.id}`)
      .set(authed(tokenA))
      .send({ reason: 'Talão relido: valor correto', totalCents: 8000 })
      .expect(200);
    const afterCorrection = (await api()
      .get(`/api/v1/vehicles/${linkedVehicleId}/expenses`)
      .set(authed(tokenA))
      .expect(200)).body as ExpenseListResponse;
    expect(afterCorrection.data.find((item) => item.id === autoExpenseId)?.amountCents).toBe(8000);

    // Eliminar o abastecimento elimina a despesa associada.
    await api().delete(`/api/v1/refuellings/${refuelling.id}`).set(authed(tokenA)).expect(204);
    const afterDelete = (await api()
      .get(`/api/v1/vehicles/${linkedVehicleId}/expenses`)
      .set(authed(tokenA))
      .expect(200)).body as ExpenseListResponse;
    expect(afterDelete.data.map((item) => item.refuellingId)).toEqual([byLitres.id]);
  });

  it('regista manutenção e documentos com estados de validade', async () => {
    const maintenance = await api()
      .post(`/api/v1/vehicles/${vehicleAId}/maintenance`)
      .set(authed(tokenA))
      .send({
        kind: 'oil',
        title: 'Mudança de óleo',
        amountCents: 6500,
        occurredAt: daysFromNow(-30),
        odometerKm: 30_100,
        nextDate: daysFromNow(180),
        nextKm: 40_000,
      })
      .expect(201);
    expect(maintenance.body).toMatchObject({ title: 'Mudança de óleo', amountCents: 6500 });

    const maintenanceList = await api()
      .get(`/api/v1/vehicles/${vehicleAId}/maintenance`)
      .set(authed(tokenA))
      .expect(200);
    expect(maintenanceList.body).toHaveLength(1);

    const ipo = await api()
      .post(`/api/v1/vehicles/${vehicleAId}/documents`)
      .set(authed(tokenA))
      .send({ type: 'IPO', dueDate: daysFromNow(10), alertDays: 30 })
      .expect(201);
    expect(ipo.body).toMatchObject({ status: 'expiring', daysUntilDue: 10 });

    await api()
      .post(`/api/v1/vehicles/${vehicleAId}/documents`)
      .set(authed(tokenA))
      .send({ type: 'IUC', dueDate: daysFromNow(-5), alertDays: 30 })
      .expect(201);

    const documents = await api()
      .get(`/api/v1/vehicles/${vehicleAId}/documents`)
      .set(authed(tokenA))
      .expect(200);
    const list = documents.body as VehicleDocument[];
    expect(list.map((document) => document.type)).toEqual(['IUC', 'IPO']);
    expect(list[0]?.status).toBe('expired');
    expect(list[1]?.status).toBe('expiring');

    const relaxed = await api()
      .patch(`/api/v1/documents/${(ipo.body as { id: string }).id}`)
      .set(authed(tokenA))
      .send({ alertDays: 0 })
      .expect(200);
    expect((relaxed.body as VehicleDocument).status).toBe('valid');

    await api()
      .delete(`/api/v1/documents/${(ipo.body as { id: string }).id}`)
      .set(authed(tokenA))
      .expect(204);
  });

  it('sem abastecimentos completos devolve insuficiência e consumo declarado', async () => {
    const response = await api()
      .get(`/api/v1/vehicles/${vehicleBId}/consumption`)
      .set(authed(tokenB))
      .expect(200);
    const summary = response.body as ConsumptionSummary;
    expect(summary.insufficientData).toBe(true);
    expect(summary.computed.averageL100).toBeNull();
    expect(summary.effective).toEqual({ l100: 6.1, source: 'declared' });
  });
});
