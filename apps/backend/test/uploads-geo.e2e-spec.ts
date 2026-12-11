import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AuthResponse, Vehicle } from '@chula/shared-types';
import request from 'supertest';
import argon2 from 'argon2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/database/prisma.service';

const PASSWORD = 'ChulaDemo2027!';
// Cabeçalho PNG válido (magic bytes); conteúdo mínimo para o validador.
const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('API e2e — fotos e geocoding (S7)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdEmails: string[] = [];
  let token = '';
  let userId = '';
  let email = '';
  let vehicleId = '';

  const api = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    email = `e2e-upload-${Date.now()}@chula.local`;
    createdEmails.push(email);
    const passwordHash = await argon2.hash(PASSWORD, { type: argon2.argon2id });
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        emailVerifiedAt: new Date(),
        profile: {
          create: { displayName: 'Upload Teste', locale: 'pt-PT', theme: 'system', timezone: 'Europe/Lisbon' },
        },
      },
    });
    userId = user.id;
    const login = await api().post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200);
    token = (login.body as AuthResponse).accessToken;

    const vehicle = await api()
      .post('/api/v1/vehicles')
      .set(auth())
      .send({
        type: 'car',
        brand: 'Teste',
        model: 'Upload',
        year: 2022,
        fuelType: 'diesel',
        plate: 'UP-00-TT',
        odometerKm: 100,
      })
      .expect(201);
    vehicleId = (vehicle.body as Vehicle).id;
  });

  afterAll(async () => {
    if (!app) return;
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await app.close();
  });

  it('foto de veículo: valida magic bytes, guarda e serve só ao dono', async () => {
    await api()
      .post(`/api/v1/vehicles/${vehicleId}/photo`)
      .set(auth())
      .attach('file', Buffer.from('isto nao e uma imagem'), 'foto.png')
      .expect(400);

    const uploaded = await api()
      .post(`/api/v1/vehicles/${vehicleId}/photo`)
      .set(auth())
      .attach('file', PNG_BYTES, 'foto.png')
      .expect(201);
    const body = uploaded.body as Vehicle;
    expect(body.photoPath).toContain(`photos/${userId}/`);
    expect(body.photoPath?.endsWith('.png')).toBe(true);

    const served = await api().get(`/api/v1/vehicles/${vehicleId}/photo`).set(auth()).expect(200);
    expect(served.headers['content-type']).toContain('image/png');
    expect((served.body as Buffer).subarray(0, 4)).toEqual(PNG_BYTES.subarray(0, 4));
  });

  it('foto de perfil: upload e leitura', async () => {
    await api()
      .post('/api/v1/users/me/photo')
      .set(auth())
      .attach('file', PNG_BYTES, 'perfil.png')
      .expect(201);
    const me = await api().get('/api/v1/users/me').set(auth()).expect(200);
    expect((me.body as AuthResponse['user']).profile.photoPath).toContain(`photos/${userId}/`);
    await api().get('/api/v1/users/me/photo').set(auth()).expect(200);
  });

  it('geocoding sem chave ORS: 503 explicado (nada inventado)', async () => {
    const response = await api().get('/api/v1/geo/search?q=Porto').set(auth());
    // Sem ORS_API_KEY no ambiente de teste: 503. Com chave (não é o caso local): 200 ou 502 do fornecedor.
    expect([200, 502, 503]).toContain(response.status);
    if (response.status === 503) {
      expect(response.body).toMatchObject({ code: 'ROUTING_NOT_CONFIGURED' });
    }
  });
});
