import { z } from 'zod';
import {
  COST_METHODS,
  DISTANCE_SOURCES,
  DOCUMENT_TYPES,
  EXPENSE_CATEGORIES,
  FAVORITE_TARGET_KINDS,
  FUEL_TYPES,
  LOCALES,
  PAYMENT_METHODS,
  ROAD_EVENT_TYPES,
  THEMES,
  VEHICLE_TYPES,
} from '@chula/shared-types';

/**
 * Política de palavra-passe (DEC-046, modernização): mínimo de 8 caracteres,
 * máximo de 128, sem exigir combinações artificiais de classes. Rejeita
 * passwords demasiado comuns/previsíveis. Comprimento > composição.
 */
export const PASSWORD_MIN_LENGTH = 8;

const COMMON_PASSWORDS = new Set(
  [
    '12345678', '123456789', '1234567890', '87654321', '11111111', '00000000',
    'password', 'password1', 'password123', 'qwerty', 'qwerty123', 'qwertyui',
    'abcdefgh', 'abcd1234', 'admin123', 'admin2024', 'letmein', 'welcome', 'welcome123',
    'iloveyou', 'monkey', 'dragon', 'football', 'baseball', 'sunshine', 'princess',
    '123123', '123123123', 'abc123', 'abc12345', 'senha', 'senha123', '123senha',
    'portugal', 'lisboa', 'porto', 'chulaai', 'chula2027',
  ].map((value) => value.toLowerCase()),
);

export function isCommonPassword(password: string): boolean {
  const normalized = password.trim().toLowerCase();
  if (COMMON_PASSWORDS.has(normalized)) return true;
  // Sequências simples e repetições do mesmo carácter.
  if (/^(.)\1+$/.test(normalized)) return true;
  if ('abcdefghijklmnopqrstuvwxyz0123456789'.includes(normalized) && normalized.length >= 6) return true;
  return false;
}

/** 0 fraca · 1 média-baixa · 2 média · 3 forte (para o indicador visual). */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 {
  if (password.length < PASSWORD_MIN_LENGTH || isCommonPassword(password)) return 0;
  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/\d/.test(password)) classes += 1;
  if (/[^A-Za-z0-9]/.test(password)) classes += 1;
  let score = 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16 || classes >= 3) score += 1;
  return Math.min(3, score) as 1 | 2 | 3;
}

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('E-mail inválido')
  .max(254);

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `A palavra-passe deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres`)
  .max(128, 'A palavra-passe não pode exceder 128 caracteres')
  .refine((value) => !isCommonPassword(value), {
    message: 'Palavra-passe demasiado comum. Escolha uma menos previsível.',
  });

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(2).max(60),
  locale: z.enum(LOCALES).default('pt-PT'),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  deviceLabel: z.string().trim().max(120).optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(32).max(512),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(512),
  password: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export const verifyEmailSchema = z.object({ token: z.string().min(32).max(512) });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});
export const resendVerificationSchema = z.object({ email: emailSchema });

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60).optional(),
    locale: z.enum(LOCALES).optional(),
    theme: z.enum(THEMES).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Indique pelo menos um campo a atualizar',
  });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/**
 * Matrícula PT no formato XX-XX-XX: remove tudo o que não for letra/número,
 * converte para maiúsculas e insere hífenes de 2 em 2 (máx. 6 caracteres).
 * Ex.: "aa00aa " -> "AA-00-AA".
 */
export function formatPlate(raw: string): string {
  const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const groups: string[] = [];
  for (let index = 0; index < compact.length; index += 2) {
    groups.push(compact.slice(index, index + 2));
  }
  return groups.join('-');
}

export function isValidPlate(formatted: string): boolean {
  return /^[A-Z0-9]{2}-[A-Z0-9]{2}-[A-Z0-9]{2}$/.test(formatted);
}

export const plateSchema = z
  .string()
  .transform((value) => formatPlate(value))
  .refine((value) => isValidPlate(value), {
    message: 'Matrícula inválida: use 6 caracteres (ex.: AA-00-AA).',
  });

export const vehicleSchema = z.object({
  kind: z.enum(['own', 'borrowed']).default('own'),
  type: z.enum(VEHICLE_TYPES),
  brand: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(60),
  version: z.string().trim().max(60).optional(),
  year: z.number().int().min(1900).max(2100),
  fuelType: z.enum(FUEL_TYPES),
  displacementCc: z.number().int().min(1).max(10000).optional(),
  plate: plateSchema,
  odometerKm: z.number().int().min(0).max(3_000_000).optional(),
  consumptionL100Declared: z.number().positive().max(100).optional(),
  category: z.enum(['daily', 'leisure', 'other']).default('daily'),
  isMain: z.boolean().default(false),
});
export type VehicleInput = z.infer<typeof vehicleSchema>;

export const vehicleUpdateSchema = vehicleSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Indique pelo menos um campo a atualizar',
  });
export type VehicleUpdateInput = z.infer<typeof vehicleUpdateSchema>;

export const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(50),
});
export type ListQuery = z.infer<typeof listQuerySchema>;

export const dateRangeSchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'O intervalo de datas é inválido',
  });
export type DateRange = z.infer<typeof dateRangeSchema>;

export const refuellingSchema = z
  .object({
    occurredAt: z.coerce.date(),
    stationText: z.string().trim().max(120).optional(),
    fuelStationId: z.string().uuid().optional(),
    fuelType: z.enum(FUEL_TYPES),
    /** Valor total pago em cêntimos (2 de 3 com preço/litros — DEC-046). */
    totalCents: z.number().int().positive().max(10_000_000).optional(),
    pricePerLitreEur: z.number().positive().max(100).optional(),
    litres: z.number().positive().max(10_000).optional(),
    odometerKm: z.number().int().min(0).max(3_000_000),
    isFullTank: z.boolean().default(false),
    sourceOfPrice: z.enum(['station_live', 'station_cached', 'declared', 'demo']),
  })
  .refine(
    (value) =>
      [value.totalCents, value.pricePerLitreEur, value.litres].filter((entry) => entry !== undefined)
        .length >= 2,
    { message: 'Indique pelo menos dois de: valor total, preço por litro, litros.' },
  );
export type RefuellingInput = z.infer<typeof refuellingSchema>;

export const refuellingCorrectionSchema = z
  .object({
    reason: z.string().trim().min(3).max(500),
    occurredAt: z.coerce.date().optional(),
    stationText: z.string().trim().max(120).optional(),
    fuelType: z.enum(FUEL_TYPES).optional(),
    totalCents: z.number().int().positive().max(10_000_000).optional(),
    pricePerLitreEur: z.number().positive().max(100).optional(),
    litres: z.number().positive().max(10_000).optional(),
    odometerKm: z.number().int().min(0).max(3_000_000).optional(),
    isFullTank: z.boolean().optional(),
    sourceOfPrice: z.enum(['station_live', 'station_cached', 'declared', 'demo']).optional(),
  })
  .refine((value) => Object.keys(value).some((key) => key !== 'reason'), {
    message: 'Indique pelo menos um campo a corrigir além do motivo',
  });
export type RefuellingCorrectionInput = z.infer<typeof refuellingCorrectionSchema>;

export const expenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  amountCents: z.number().int().positive().max(10_000_000),
  occurredAt: z.coerce.date(),
  odometerKm: z.number().int().min(0).max(3_000_000).optional(),
  note: z.string().trim().max(500).optional(),
});
export type ExpenseInput = z.infer<typeof expenseSchema>;

export const expenseUpdateSchema = expenseSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Indique pelo menos um campo a atualizar',
  });
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;

export const expenseListQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(50),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'O intervalo de datas é inválido',
  });
export type ExpenseListQuery = z.infer<typeof expenseListQuerySchema>;

export const refuellingListQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(50),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: 'O intervalo de datas é inválido',
  });
export type RefuellingListQuery = z.infer<typeof refuellingListQuerySchema>;

export const maintenanceSchema = z.object({
  kind: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(120),
  amountCents: z.number().int().nonnegative().max(10_000_000),
  occurredAt: z.coerce.date(),
  odometerKm: z.number().int().min(0).max(3_000_000).optional(),
  nextDate: z.coerce.date().optional(),
  nextKm: z.number().int().min(0).max(3_000_000).optional(),
});
export type MaintenanceInput = z.infer<typeof maintenanceSchema>;

export const maintenanceUpdateSchema = maintenanceSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Indique pelo menos um campo a atualizar',
  });
export type MaintenanceUpdateInput = z.infer<typeof maintenanceUpdateSchema>;

export const documentSchema = z.object({
  type: z.enum(DOCUMENT_TYPES),
  issuerText: z.string().trim().max(120).optional(),
  dueDate: z.coerce.date(),
  alertDays: z.number().int().min(0).max(365).default(30),
});
export type DocumentInput = z.infer<typeof documentSchema>;

export const documentUpdateSchema = documentSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Indique pelo menos um campo a atualizar',
  });
export type DocumentUpdateInput = z.infer<typeof documentUpdateSchema>;

/**
 * Pesquisa de postos (FUEL-003). Lat/lng vêm juntas ou não vêm; sem
 * coordenadas a ordenação é por preço do combustível pedido (ou nome).
 */
export const fuelStationSearchSchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    q: z.string().trim().min(2).max(80).optional(),
    radiusKm: z.coerce.number().positive().max(200).default(25),
    fuel: z.enum(FUEL_TYPES).optional(),
    brand: z.string().trim().min(1).max(80).optional(),
    sort: z.enum(['price', 'distance']).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: z.string().trim().max(64).optional(),
  })
  .refine((value) => (value.lat === undefined) === (value.lng === undefined), {
    message: 'Indique latitude e longitude em conjunto',
    path: ['lat'],
  })
  .refine((value) => value.sort !== 'distance' || value.lat !== undefined, {
    message: 'Ordenação por distância requer coordenadas',
    path: ['sort'],
  });
export type FuelStationSearch = z.infer<typeof fuelStationSearchSchema>;

export const fuelStationPricesQuerySchema = z.object({
  fuel: z.enum(FUEL_TYPES).optional(),
});
export type FuelStationPricesQuery = z.infer<typeof fuelStationPricesQuerySchema>;

// --- CarPool (S3/S4) ---
const euroText = z.string().trim().max(120).optional();

export const rideStopInputSchema = z.object({
  label: z.string().trim().min(2).max(160),
  exactAddress: z.string().trim().max(255).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  distanceFromPrevKm: z.number().positive().max(10000).optional(),
  distanceSource: z.enum(DISTANCE_SOURCES).default('declared'),
  tollCentsFromPrev: z.number().int().min(0).max(1_000_000).default(0),
});
export type RideStopInput = z.infer<typeof rideStopInputSchema>;

export const rideCreateSchema = z
  .object({
    vehicleId: z.string().uuid(),
    departsAt: z.coerce.date(),
    seatsTotal: z.number().int().min(1).max(9),
    driverIncluded: z.boolean().default(true),
    notesPublic: z.string().trim().max(500).optional(),
    fuelPricePerLitre: z.number().positive().max(100),
    priceSourceText: euroText,
    consumptionL100Used: z.number().positive().max(100).optional(),
    costMethod: z.enum(COST_METHODS).default('proportional'),
    globalTollsCents: z.number().int().min(0).max(1_000_000).default(0),
    stops: z.array(rideStopInputSchema).min(2).max(12),
  })
  .refine((ride) => ride.departsAt.getTime() > Date.now(), {
    message: 'A partida tem de ser no futuro',
    path: ['departsAt'],
  })
  .refine(
    (ride) =>
      ride.stops
        .slice(1)
        .every(
          (stop) =>
            stop.distanceSource === 'routing' ||
            (stop.distanceFromPrevKm !== undefined && stop.distanceFromPrevKm > 0),
        ),
    {
      message:
        'Cada troço precisa de distância declarada (>0) ou distanceSource=routing com coordenadas',
      path: ['stops'],
    },
  );
export type RideCreateInput = z.infer<typeof rideCreateSchema>;

/**
 * O routing automático (OpenRouteService) está pendente de chave/serviço
 * (DEC-032): na criação só se aceita distância `declared` rotulada.
 * Validado no serviço para a mensagem ser explícita; aqui fica o contrato.
 */
export const rideUpdateSchema = z
  .object({
    departsAt: z.coerce.date().optional(),
    seatsTotal: z.number().int().min(1).max(9).optional(),
    driverIncluded: z.boolean().optional(),
    notesPublic: z.string().trim().max(500).optional(),
    fuelPricePerLitre: z.number().positive().max(100).optional(),
    priceSourceText: euroText,
    consumptionL100Used: z.number().positive().max(100).optional(),
    costMethod: z.enum(COST_METHODS).optional(),
    globalTollsCents: z.number().int().min(0).max(1_000_000).optional(),
    stops: z.array(rideStopInputSchema).min(2).max(12).optional(),
  })
  .refine((ride) => Object.keys(ride).length > 0, {
    message: 'Indique pelo menos um campo a atualizar',
  });
export type RideUpdateInput = z.infer<typeof rideUpdateSchema>;

export const rideSearchSchema = z.object({
  origin: z.string().trim().min(1).max(120).optional(),
  destination: z.string().trim().min(1).max(120).optional(),
  date: z.coerce.date().optional(),
  seats: z.coerce.number().int().min(1).max(9).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().trim().max(64).optional(),
});
export type RideSearch = z.infer<typeof rideSearchSchema>;

export const costPreviewSchema = z.object({
  boardStopId: z.string().uuid(),
  alightStopId: z.string().uuid(),
  seats: z.number().int().min(1).max(9).default(1),
  consumptionL100Used: z.number().positive().max(100).optional(),
  fuelPricePerLitre: z.number().positive().max(100).optional(),
  method: z.enum(COST_METHODS).optional(),
});
export type CostPreviewInput = z.infer<typeof costPreviewSchema>;

export const bookingRequestSchema = z
  .object({
    boardStopId: z.string().uuid(),
    alightStopId: z.string().uuid(),
    seats: z.number().int().min(1).max(9),
    message: z.string().trim().max(500).optional(),
  })
  .refine((value) => value.boardStopId !== value.alightStopId, {
    message: 'Embarque e desembarque têm de ser paragens diferentes',
  });
export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;

export const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
export type ReasonInput = z.infer<typeof reasonSchema>;

export const cancelRideSchema = reasonSchema;

export const paymentCreateSchema = z.object({
  bookingId: z.string().uuid(),
  method: z.enum(PAYMENT_METHODS),
  amountCents: z.number().int().positive().max(10_000_000),
  declaredAt: z.coerce.date(),
  note: z.string().trim().max(500).optional(),
  justification: z.string().trim().min(3).max(500).optional(),
});
export type PaymentCreateInput = z.infer<typeof paymentCreateSchema>;

export const paymentPartialSchema = z.object({
  amountCents: z.number().int().positive().max(10_000_000),
});
export type PaymentPartialInput = z.infer<typeof paymentPartialSchema>;

export const paymentCorrectSchema = z
  .object({
    reason: z.string().trim().min(3).max(500),
    newAmountCents: z.number().int().positive().max(10_000_000).optional(),
    method: z.enum(PAYMENT_METHODS).optional(),
  })
  .refine((value) => value.newAmountCents !== undefined || value.method !== undefined, {
    message: 'Indique novo valor ou método, além do motivo',
  });
export type PaymentCorrectInput = z.infer<typeof paymentCorrectSchema>;

// --- RoadWatch / Admin / Dashboard (S5) ---
export const roadEventCreateSchema = z.object({
  type: z.enum(ROAD_EVENT_TYPES),
  label: z.string().trim().max(160).optional(),
  description: z.string().trim().max(500).optional(),
  severity: z.number().int().min(1).max(3).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type RoadEventCreateInput = z.infer<typeof roadEventCreateSchema>;

export const roadEventSearchSchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().positive().max(200).default(25),
    minLat: z.coerce.number().min(-90).max(90).optional(),
    maxLat: z.coerce.number().min(-90).max(90).optional(),
    minLng: z.coerce.number().min(-180).max(180).optional(),
    maxLng: z.coerce.number().min(-180).max(180).optional(),
    type: z.enum(ROAD_EVENT_TYPES).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine((value) => (value.lat === undefined) === (value.lng === undefined), {
    message: 'Indique latitude e longitude em conjunto',
    path: ['lat'],
  });
export type RoadEventSearch = z.infer<typeof roadEventSearchSchema>;

export const roadEventFeedbackSchema = z.object({
  kind: z.enum(['confirm', 'resolve']),
});
export type RoadEventFeedbackInput = z.infer<typeof roadEventFeedbackSchema>;

export const reportCreateSchema = z.object({
  targetKind: z.literal('road_event'),
  targetId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
});
export type ReportCreateInput = z.infer<typeof reportCreateSchema>;

export const reportResolveSchema = z.object({
  outcome: z.enum(['dismiss', 'uphold']),
  note: z.string().trim().max(500).optional(),
});
export type ReportResolveInput = z.infer<typeof reportResolveSchema>;

export const adminSuspendSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
export const adminRoleSchema = z.object({
  role: z.enum(['USER', 'ADMIN', 'SUPORTE']),
});
export type AdminRoleInput = z.infer<typeof adminRoleSchema>;

export const dashboardMonthSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'Formato AAAA-MM')
    .optional(),
});
export type DashboardMonthQuery = z.infer<typeof dashboardMonthSchema>;

export const notificationListQuerySchema = z.object({
  unread: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});
export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;

export const notificationPrefsSchema = z.object({
  category: z.enum(['booking', 'payment', 'ride', 'road', 'system']),
  emailEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
});
export type NotificationPrefsInput = z.infer<typeof notificationPrefsSchema>;

export const pushTokenSchema = z.object({
  token: z.string().trim().min(8).max(255),
  platform: z.enum(['ios', 'android', 'web']),
});
export type PushTokenInput = z.infer<typeof pushTokenSchema>;

export const favoriteCreateSchema = z.object({
  targetKind: z.enum(FAVORITE_TARGET_KINDS),
  targetId: z.string().uuid(),
});
export type FavoriteCreateInput = z.infer<typeof favoriteCreateSchema>;

export const priceAlertCreateSchema = z.object({
  stationId: z.string().uuid(),
  fuelType: z.enum(FUEL_TYPES),
  thresholdPerLitre: z.number().positive().max(100),
});
export type PriceAlertCreateInput = z.infer<typeof priceAlertCreateSchema>;

export const priceAlertUpdateSchema = z
  .object({
    active: z.boolean().optional(),
    thresholdPerLitre: z.number().positive().max(100).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Indique pelo menos um campo' });
export type PriceAlertUpdateInput = z.infer<typeof priceAlertUpdateSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
  confirmation: z.literal('ELIMINAR'),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
