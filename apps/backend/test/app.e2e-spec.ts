import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AuthResponse } from '@chula/shared-types';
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

  clear(): void {
    this.messages.length = 0;
  }
}

const PASSWORD = 'ChulaDemo2027!';
const NEW_PASSWORD = 'ChulaNova2027!';

function tokenFrom(message: EmailMessage | undefined): string {
  const match = message?.text.match(/[?&]token=([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error('Token não encontrado no e-mail de teste');
  return match[1];
}

describe('API e2e — fundação (health + auth)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: RecordingEmailProvider;
  const createdEmails: string[] = [];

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
  });

  afterAll(async () => {
    if (!app) return;
    if (createdEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    }
    await app.close();
  });

  it('health responde 200 com BD up e requestId', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.checks.database).toBe('up');
    expect(response.headers['x-request-id']).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it('protege /users/me sem token com erro estruturado', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
    expect(response.body.requestId).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it('registo → verificação → login → refresh rotativo → deteção de reutilização', async () => {
    const target = `e2e-fundacao-${Date.now()}@chula.local`;
    createdEmails.push(target);

    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: target, password: PASSWORD, displayName: 'Teste Fundação' })
      .expect(202);
    expect(register.body).toEqual({ status: 'VERIFICATION_SENT' });

    const verificationToken = tokenFrom(email.lastTo(target));
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD, deviceLabel: 'e2e' })
      .expect(200);
    const first = login.body as AuthResponse;
    expect(first.user.emailVerified).toBe(true);
    expect(first.user.profile.displayName).toBe('Teste Fundação');
    expect(first.accessToken.length).toBeGreaterThan(20);

    const me = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${first.accessToken}`)
      .expect(200);
    expect(me.body.email).toBe(target);

    const patched = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${first.accessToken}`)
      .send({ displayName: 'Nome Atualizado', theme: 'dark' })
      .expect(200);
    expect(patched.body.profile.displayName).toBe('Nome Atualizado');
    expect(patched.body.profile.theme).toBe('dark');

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.refreshToken })
      .expect(200);
    const second = refreshed.body as AuthResponse;
    expect(second.refreshToken).not.toBe(first.refreshToken);

    const reused = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.refreshToken })
      .expect(401);
    expect(reused.body.code).toBe('REFRESH_REUSED');

    // A família foi derrubada: o access token emitido na rotação deixa de servir.
    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${second.accessToken}`)
      .expect(401);
  });

  it('duplicado não enumera contas e reset de palavra-passe revoga sessões', async () => {
    const target = `e2e-reset-${Date.now()}@chula.local`;
    createdEmails.push(target);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: target, password: PASSWORD, displayName: 'Reset Teste' })
      .expect(202);
    const verify = tokenFrom(email.lastTo(target));
    await request(app.getHttpServer()).post('/api/v1/auth/verify-email').send({ token: verify }).expect(200);

    const duplicate = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: target, password: PASSWORD, displayName: 'Outra Pessoa' })
      .expect(202);
    expect(duplicate.body).toEqual({ status: 'VERIFICATION_SENT' });
    expect(await prisma.user.count({ where: { email: target } })).toBe(1);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD })
      .expect(200);
    const session = login.body as AuthResponse;

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: target })
      .expect(202);
    const resetToken = tokenFrom(email.lastTo(target));

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, password: NEW_PASSWORD })
      .expect(204);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${session.accessToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: target, password: NEW_PASSWORD })
      .expect(200);
  });

  it('logout revoga imediatamente a sessão', async () => {
    const target = `e2e-logout-${Date.now()}@chula.local`;
    createdEmails.push(target);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: target, password: PASSWORD, displayName: 'Logout Teste' })
      .expect(202);
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenFrom(email.lastTo(target)) })
      .expect(200);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: target, password: PASSWORD })
      .expect(200);
    const auth = login.body as AuthResponse;

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .expect(401);
  });
});
