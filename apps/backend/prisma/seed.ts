import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

/**
 * Seed INF-009: cria apenas dados DEMO claramente identificáveis.
 * Credenciais DEMO (utilizador comum): user1@teste.pt / user123
 * Conta ADMIN de teste (pedido do utilizador em 14/12/2026):
 * admin1@teste.pt / admin123 — palavra-passe fraca, APENAS para demo local;
 * remover ou rodar antes de qualquer ambiente acessível publicamente.
 * Nunca usar em produção/staging real.
 */
const prisma = new PrismaClient();

const DEMO_EMAIL = 'user1@teste.pt';
const DEMO_PASSWORD = 'user123'; // teste apenas; fraca de proposito para demo local
const ADMIN_EMAIL = 'admin1@teste.pt';
const ADMIN_PASSWORD = 'admin123';

async function main(): Promise<void> {
  const passwordHash = await argon2.hash(DEMO_PASSWORD, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {
      passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
    create: {
      email: DEMO_EMAIL,
      passwordHash,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          displayName: 'Utilizador DEMO',
          locale: 'pt-PT',
          theme: 'system',
          timezone: 'Europe/Lisbon',
        },
      },
    },
  });

  const adminPasswordHash = await argon2.hash(ADMIN_PASSWORD, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
  await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
    create: {
      email: ADMIN_EMAIL,
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          displayName: 'Administrador',
          locale: 'pt-PT',
          theme: 'system',
          timezone: 'Europe/Lisbon',
        },
      },
    },
  });

  await prisma.vehicle.upsert({
    where: { id: '00000000-0000-4000-8000-000000000001' },
    // Segue a conta DEMO atual se o email de demonstracao mudar.
    update: { ownerId: user.id },
    create: {
      id: '00000000-0000-4000-8000-000000000001',
      ownerId: user.id,
      kind: 'own',
      type: 'car',
      brand: 'DEMO',
      model: 'Veículo de demonstração',
      year: 2020,
      fuelType: 'diesel',
      plate: 'AA-00-DD',
      plateMasked: 'AA-**-**',
      odometerKm: 50_000,
      consumptionL100Declared: 5.2,
      category: 'daily',
      isMain: true,
      isActive: true,
    },
  });

  // Postos DEMO (FUEL-001): nunca preços reais; fonte DEMO e is_demo=true.
  const demoStations = [
    {
      externalId: 'demo-porto-001',
      name: 'DEMO — Posto Porto (demonstração)',
      brand: 'DEMO',
      address: 'Morada de demonstração, Porto',
      municipality: 'Porto',
      district: 'Porto',
      latitude: '41.157900',
      longitude: '-8.629100',
      prices: [
        { fuelType: 'diesel' as const, fuelLabel: 'DEMO Gasóleo', pricePerLitre: '1.699' },
        { fuelType: 'gasoline_95' as const, fuelLabel: 'DEMO Gasolina 95', pricePerLitre: '1.799' },
      ],
    },
    {
      externalId: 'demo-lisboa-001',
      name: 'DEMO — Posto Lisboa (demonstração)',
      brand: 'DEMO',
      address: 'Morada de demonstração, Lisboa',
      municipality: 'Lisboa',
      district: 'Lisboa',
      latitude: '38.722300',
      longitude: '-9.139300',
      prices: [
        { fuelType: 'diesel' as const, fuelLabel: 'DEMO Gasóleo', pricePerLitre: '1.649' },
        { fuelType: 'gasoline_95' as const, fuelLabel: 'DEMO Gasolina 95', pricePerLitre: '1.749' },
      ],
    },
  ];

  for (const demo of demoStations) {
    const station = await prisma.fuelStation.upsert({
      where: { source_externalId: { source: 'DEMO', externalId: demo.externalId } },
      create: {
        source: 'DEMO',
        externalId: demo.externalId,
        name: demo.name,
        brand: demo.brand,
        address: demo.address,
        municipality: demo.municipality,
        district: demo.district,
        latitude: demo.latitude,
        longitude: demo.longitude,
      },
      update: {},
      select: { id: true },
    });
    for (const price of demo.prices) {
      const latest = await prisma.fuelPrice.findFirst({
        where: { stationId: station.id, fuelType: price.fuelType },
        orderBy: { fetchedAt: 'desc' },
        select: { pricePerLitre: true },
      });
      if (latest && Number(latest.pricePerLitre) === Number(price.pricePerLitre)) continue;
      await prisma.fuelPrice.create({
        data: {
          stationId: station.id,
          fuelType: price.fuelType,
          fuelLabel: price.fuelLabel,
          pricePerLitre: price.pricePerLitre,
          source: 'DEMO',
          isDemo: true,
          sourceUpdatedAt: null,
          fetchedAt: new Date(),
        },
      });
    }
  }

  console.log(`Seed DEMO concluído: ${DEMO_EMAIL} (dados claramente marcados como DEMO).`);
}

main()
  .catch((error: unknown) => {
    console.error('Falha no seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
