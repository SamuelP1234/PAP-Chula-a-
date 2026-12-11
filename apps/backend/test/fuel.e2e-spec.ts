import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type {
  AuthResponse,
  FuelPriceView,
  FuelStationListResponse,
  FuelStationSummary,
} from '@chula/shared-types';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/database/prisma.service';
import { FUEL_PRICE_SOURCE, type FuelPriceSource } from '../src/modules/fuel/dgeg-fuel.source';
import { FuelSyncService } from '../src/modules/fuel/fuel-sync.service';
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

const SYNC_SOURCE_TIME = new Date(Date.now() - 60_000);

/** Fonte DGEG falsa, determinística, sem rede (contrato FUEL-001). */
const fakeSource: FuelPriceSource = {
  async listFuelTypes() {
    return [
      { id: 2101, label: 'Gasóleo simples', roadFuel: true },
      { id: 3201, label: 'Gasolina simples 95', roadFuel: true },
      { id: 2155, label: 'Gasóleo de aquecimento', roadFuel: false },
    ];
  },
  async searchStations({ fuelId, page }) {
    if (page > 1) return { total: 2, stations: [] };
    const common = {
      brand: 'TESTE',
      address: 'Rua de Teste 1',
      district: 'Porto',
      // Fixo durante a execução: a DGEG devolve a mesma DataAtualizacao
      // entre syncs; new Date() por chamada tornaria cada sync "novo".
      sourceUpdatedAt: SYNC_SOURCE_TIME,
    };
    if (fuelId === 2101) {
      return {
        total: 2,
        stations: [
          {
            ...common,
            externalId: 'sync-test-porto',
            name: 'Posto Teste Porto',
            municipality: 'Porto',
            latitude: 41.15,
            longitude: -8.61,
            fuelType: 'diesel' as const,
            fuelLabel: 'Gasóleo simples',
            pricePerLitre: 1.55,
          },
          {
            ...common,
            externalId: 'sync-test-gaia',
            name: 'Posto Teste Gaia',
            municipality: 'Vila Nova de Gaia',
            latitude: 41.13,
            longitude: -8.61,
            fuelType: 'diesel' as const,
            fuelLabel: 'Gasóleo simples',
            pricePerLitre: 1.5,
          },
        ],
      };
    }
    return {
      total: 1,
      stations: [
        {
          ...common,
          externalId: 'sync-test-porto',
          name: 'Posto Teste Porto',
          municipality: 'Porto',
          latitude: 41.15,
          longitude: -8.61,
          fuelType: 'gasoline_95' as const,
          fuelLabel: 'Gasolina simples 95',
          pricePerLitre: 1.7,
        },
      ],
    };
  },
};

const PASSWORD = 'ChulaDemo2027!';

function tokenFrom(message: EmailMessage | undefined): string {
  const match = message?.text.match(/[?&]token=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error('Token não encontrado no e-mail de teste');
  return match[1];
}

describe('API e2e — combustível (FUEL-001/002/003)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: RecordingEmailProvider;
  let token = '';
  const createdEmails: string[] = [];

  const api = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    email = new RecordingEmailProvider();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailProvider)
      .useValue(email)
      .overrideProvider(FUEL_PRICE_SOURCE)
      .useValue(fakeSource)
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const target = `e2e-fuel-${Date.now()}@chula.local`;
    createdEmails.push(target);
    await api()
      .post('/api/v1/auth/register')
      .send({ email: target, password: PASSWORD, displayName: 'Fuel Teste' })
      .expect(202);
    await api()
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFrom(email.lastTo(target)) })
      .expect(200);
    const login = await api()
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD })
      .expect(200);
    token = (login.body as AuthResponse).accessToken;
  });

  afterAll(async () => {
    if (!app) return;
    await prisma.fuelStation.deleteMany({ where: { externalId: { startsWith: 'sync-test-' } } });
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await app.close();
  });

  it('sincroniza de forma idempotente (2ª vez sem preços novos)', async () => {
    const sync = app.get(FuelSyncService);
    const first = await sync.syncOnce();
    expect(first.errors).toEqual([]);
    expect(first.stationsUpserted).toBe(3);
    expect(first.pricesInserted).toBe(3);

    const second = await sync.syncOnce();
    expect(second.pricesInserted).toBe(0);
    expect(second.pricesUnchanged).toBe(3);
    expect(second.errors).toEqual([]);
  });

  it('pesquisa por raio com proveniência e ordenação por distância', async () => {
    const response = await api()
      .get('/api/v1/fuel-stations?lat=41.1579&lng=-8.6291&radiusKm=25&fuel=diesel&sort=distance')
      .set(auth())
      .expect(200);
    const body = response.body as FuelStationListResponse;
    expect(body.attribution).toContain('DGEG');
    const testStations = body.data.filter((station) => station.externalId.startsWith('sync-test-'));
    expect(testStations).toHaveLength(2);
    expect(testStations[0]?.name).toBe('Posto Teste Porto');
    expect(testStations[0]?.distanceKm).toBeLessThan(testStations[1]?.distanceKm ?? 999);
    const diesel = testStations[0]?.prices.find((price) => price.fuelType === 'diesel');
    expect(diesel).toMatchObject({
      pricePerLitre: 1.55,
      currency: 'EUR',
      source: 'DGEG',
      isDemo: false,
      freshness: 'current',
    });
    expect(diesel?.ageMinutes).toBeGreaterThanOrEqual(0);
    expect(diesel?.sourceUpdatedAt).toBeTruthy();
  });

  it('filtra por combustível e ordena por preço; detalhe e preços respondem', async () => {
    const byPrice = await api()
      .get('/api/v1/fuel-stations?fuel=diesel&sort=price&limit=50')
      .set(auth())
      .expect(200);
    const body = byPrice.body as FuelStationListResponse;
    const dieselPrices = body.data
      .map((station) => station.prices.find((price) => price.fuelType === 'diesel'))
      .filter(Boolean) as FuelPriceView[];
    const prices = dieselPrices.map((price) => price.pricePerLitre);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(prices).toContain(1.5);

    const station = (await prisma.fuelStation.findFirst({
      where: { externalId: 'sync-test-porto' },
    })) as { id: string };
    const detail = await api().get(`/api/v1/fuel-stations/${station.id}`).set(auth()).expect(200);
    const detailBody = detail.body as FuelStationSummary;
    expect(detailBody.prices.map((price) => price.fuelType).sort()).toEqual([
      'diesel',
      'gasoline_95',
    ]);
    expect(detailBody.latitude).toBeCloseTo(41.15, 4);

    const pricesResponse = await api()
      .get(`/api/v1/fuel-stations/${station.id}/prices?fuel=diesel`)
      .set(auth())
      .expect(200);
    expect(pricesResponse.body).toHaveLength(1);
    expect(pricesResponse.body[0]).toMatchObject({ fuelType: 'diesel', pricePerLitre: 1.55 });

    await api().get('/api/v1/fuel-stations/00000000-0000-4000-8000-000000000099').set(auth()).expect(404);
    await api().get('/api/v1/fuel-stations').expect(401);
  });

  it('estação DEMO do seed aparece com frescura demo, nunca como preço real', async () => {
    const response = await api()
      .get('/api/v1/fuel-stations?q=DEMO&fuel=diesel')
      .set(auth())
      .expect(200);
    const body = response.body as FuelStationListResponse;
    const demo = body.data.find((station) => station.externalId === 'demo-porto-001');
    expect(demo).toBeDefined();
    expect(demo?.prices[0]).toMatchObject({ source: 'DEMO', isDemo: true, freshness: 'demo' });
  });

  it('valida lat/lng em conjunto', async () => {
    await api().get('/api/v1/fuel-stations?lat=41.1').set(auth()).expect(400);
  });
});
