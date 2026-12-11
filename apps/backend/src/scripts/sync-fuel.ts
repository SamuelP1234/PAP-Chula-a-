import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { FuelSyncService } from '../modules/fuel/fuel-sync.service';

/**
 * Ingestão manual/agendada FUEL-002: pnpm fuel:sync (compila e corre o JS,
 * para os metadados de DI existirem; tsx não os emite).
 * Idempotente. Em produção deve correr por job externo (cron) espaçado,
 * nunca por pedidos do cliente.
 */
async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['log', 'warn', 'error'] });
  try {
    const sync = app.get(FuelSyncService);
    const result = await sync.syncOnce();
    console.log(JSON.stringify(result, null, 2));
    if (Object.keys(result.fuels).length === 0) {
      process.exitCode = 1;
    }
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error('Falha na sincronização de combustível:', error);
  process.exitCode = 1;
});
