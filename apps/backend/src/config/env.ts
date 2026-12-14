import { z } from 'zod';

/**
 * Validação de ambiente no arranque (INF-004). Falhar cedo é preferível a correr
 * com segredos ausentes ou URLs inválidas.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET deve ter pelo menos 32 caracteres'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().max(86_400).default(900),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().max(365).default(30),
  APP_PUBLIC_URL: z.string().url().default('http://localhost:8081'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:8081'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_FROM: z.string().default('Chula Aí <no-reply@chula.local>'),
  /** Base do adaptador de preços PT (DEC-031). Sem chave: endpoints públicos DGEG. */
  DGEG_BASE_URL: z.string().url().default('https://precoscombustiveis.dgeg.gov.pt'),
  EXPO_PUSH_BASE_URL: z.string().url().default('https://exp.host/~/api/v2/push/send'),
  /** Intervalo do job de sync DGEG em minutos (0 = desligado; ignorado em test). */
  FUEL_SYNC_INTERVAL_MINUTES: z.coerce.number().int().min(0).max(1440).default(60),
  /** OpenRouteService (DEC-032): só servidor; sem chave, routing fica indisponível explicado. */
  ORS_API_KEY: z.string().optional(),
  ORS_BASE_URL: z.string().url().default('https://api.heigit.org/openrouteservice'),
  UPLOADS_DIR: z.string().default('uploads'),
  /** Páginas máximas por combustível numa sincronização (FUEL-002; 0 = todas). */
  FUEL_SYNC_MAX_PAGES: z.coerce.number().int().min(0).max(200).default(3),
  FUEL_SYNC_PAGE_SIZE: z.coerce.number().int().min(1).max(100).default(50),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuração de ambiente inválida: ${detail}`);
  }
  return result.data;
}
