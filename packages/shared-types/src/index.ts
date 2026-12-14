/**
 * Tipos e enums partilhados. Fonte normativa: Volumes II/III/VI.
 * Não colocar aqui regras de negócio executáveis — apenas contratos.
 */

export const USER_ROLES = ['USER', 'ADMIN', 'SUPORTE'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'SUSPENDED', 'DELETED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const LOCALES = ['pt-PT', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

export const VEHICLE_KINDS = ['own', 'borrowed'] as const;
export type VehicleKind = (typeof VEHICLE_KINDS)[number];

export const VEHICLE_TYPES = ['car', 'motorcycle', 'other'] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const VEHICLE_CATEGORIES = ['daily', 'leisure', 'other'] as const;
export type VehicleCategory = (typeof VEHICLE_CATEGORIES)[number];

export const FUEL_TYPES = ['gasoline_95', 'gasoline_98', 'diesel', 'lpg', 'electric', 'other'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const EXPENSE_CATEGORIES = [
  'fuel',
  'tolls',
  'maintenance',
  'insurance',
  'tax',
  'inspection',
  'parking',
  'washing',
  'other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const DOCUMENT_TYPES = ['IPO', 'IUC', 'INSURANCE', 'OTHER'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export interface ApiErrorBody {
  code: string;
  message: string;
  requestId: string;
  details?: Record<string, unknown>;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  version: string;
  timestamp: string;
  checks: {
    database: 'up' | 'down';
  };
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  profile: {
    displayName: string;
    locale: Locale;
    theme: Theme;
    timezone: string;
    photoPath: string | null;
  };
}

export interface AuthTokens {
  accessToken: string;
  /** O refresh token só é devolvido ao cliente; o servidor guarda apenas o hash. */
  refreshToken: string;
  accessExpiresInSeconds: number;
}

export interface AuthResponse extends AuthTokens {
  user: AuthUser;
}

export interface Vehicle {
  id: string;
  kind: VehicleKind;
  type: VehicleType;
  brand: string;
  model: string;
  version: string | null;
  year: number;
  fuelType: FuelType;
  displacementCc: number | null;
  plate: string;
  plateMasked: string;
  odometerKm: number;
  consumptionL100Declared: number | null;
  photoPath: string | null;
  category: VehicleCategory;
  isMain: boolean;
  isActive: boolean;
  countryCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface Refuelling {
  id: string;
  vehicleId: string;
  occurredAt: string;
  stationText: string | null;
  fuelStationId: string | null;
  fuelType: FuelType;
  totalCents: number;
  pricePerLitreEur: number;
  litres: number;
  odometerKm: number;
  isFullTank: boolean;
  sourceOfPrice: PriceSource;
  createdAt: string;
  updatedAt: string;
}

export const PRICE_SOURCES = ['station_live', 'station_cached', 'declared', 'demo'] as const;
export type PriceSource = (typeof PRICE_SOURCES)[number];

export interface ConsumptionSample {
  fromRefuellingId: string;
  toRefuellingId: string;
  fromOdometerKm: number;
  toOdometerKm: number;
  distanceKm: number;
  litres: number;
  costCents: number;
  l100: number;
  endedAt: string;
}

export interface ConsumptionSummary {
  vehicleId: string;
  computed: {
    averageL100: number | null;
    sampleCount: number;
    totalLitres: number;
    totalDistanceKm: number;
    totalCostCents: number;
    costPerKmCents: number | null;
  };
  declaredL100: number | null;
  effective: {
    l100: number | null;
    source: 'computed' | 'declared' | 'insufficient';
  };
  insufficientData: boolean;
  samples: ConsumptionSample[];
}

export interface Expense {
  id: string;
  vehicleId: string;
  /** Abastecimento que originou esta despesa (null = despesa manual). */
  refuellingId: string | null;
  category: ExpenseCategory;
  amountCents: number;
  occurredAt: string;
  odometerKm: number | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseTotals {
  totalCents: number;
  count: number;
  byCategory: Partial<Record<ExpenseCategory, number>>;
}

export interface ExpenseListResponse {
  data: Expense[];
  totals: ExpenseTotals;
}

export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  kind: string;
  title: string;
  amountCents: number;
  occurredAt: string;
  odometerKm: number | null;
  nextDate: string | null;
  nextKm: number | null;
  createdAt: string;
  updatedAt: string;
}

export const FUEL_STATION_SOURCES = ['DGEG', 'DEMO'] as const;
export type FuelStationSource = (typeof FUEL_STATION_SOURCES)[number];

export type PriceFreshness = 'current' | 'stale' | 'unknown' | 'demo';

export interface FuelPriceView {
  fuelType: FuelType;
  fuelLabel: string | null;
  pricePerLitre: number;
  currency: 'EUR';
  source: FuelStationSource;
  isDemo: boolean;
  fetchedAt: string;
  sourceUpdatedAt: string | null;
  ageMinutes: number;
  freshness: PriceFreshness;
}

export interface FuelStationSummary {
  id: string;
  source: FuelStationSource;
  externalId: string;
  name: string;
  brand: string | null;
  address: string | null;
  municipality: string | null;
  district: string | null;
  latitude: number;
  longitude: number;
  distanceKm: number | null;
  prices: FuelPriceView[];
}

export interface FuelStationListResponse {
  data: FuelStationSummary[];
  nextCursor: string | null;
  /** Atribuição obrigatória da fonte (termos DGEG, DEC-031). */
  attribution: string;
}

export const RIDE_STATUSES = ['SCHEDULED', 'CANCELLED'] as const;
export type RideStatus = (typeof RIDE_STATUSES)[number];

export const RIDE_STOP_KINDS = ['origin', 'stop', 'destination'] as const;
export type RideStopKind = (typeof RIDE_STOP_KINDS)[number];

export const DISTANCE_SOURCES = ['routing', 'declared'] as const;
export type DistanceSource = (typeof DISTANCE_SOURCES)[number];

export const BOOKING_STATUSES = ['REQUESTED', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const COST_METHODS = ['proportional', 'equal'] as const;
export type CostMethod = (typeof COST_METHODS)[number];

export interface RideStop {
  id: string;
  seq: number;
  kind: RideStopKind;
  label: string;
  /** Só presente para condutor e passageiro aceite nesse embarque/desembarque. */
  exactAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  distanceFromPrevKm: number | null;
  distanceSource: DistanceSource;
  tollCentsFromPrev: number;
}

export interface RideVehicleSummary {
  id: string;
  brand: string;
  model: string;
  type: VehicleType;
  fuelType: FuelType;
  plateMasked: string;
}

export interface CostShareView {
  userId: string;
  bookingId: string | null;
  isDriver: boolean;
  distanceKm: number;
  amountCents: number;
}

export interface CostEstimateView {
  id: string;
  version: number;
  method: CostMethod;
  totalCents: number;
  fuelCents: number;
  tollsCents: number;
  globalTollsCents: number;
  currency: string;
  assumptions: Record<string, unknown>;
  createdAt: string;
  shares: CostShareView[];
}

export interface Ride {
  id: string;
  driverId: string;
  driverDisplayName: string;
  vehicle: RideVehicleSummary;
  status: RideStatus;
  departsAt: string;
  seatsTotal: number;
  driverIncluded: boolean;
  currency: string;
  notesPublic: string | null;
  fuelPricePerLitre: number;
  consumptionL100Used: number;
  costMethod: CostMethod;
  stops: RideStop[];
  /** Lugares livres por troço (índice = troço a partir da paragem seq). */
  freeSeatsPerSegment: number[];
  latestEstimate: CostEstimateView | null;
  myShareCents: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: string;
  rideId: string;
  passengerId: string;
  passengerDisplayName: string;
  boardStopId: string;
  alightStopId: string;
  boardLabel: string;
  alightLabel: string;
  boardExactAddress: string | null;
  alightExactAddress: string | null;
  seats: number;
  status: BookingStatus;
  message: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export const PAYMENT_METHODS = ['money', 'mb_way', 'transfer', 'demo_card', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_EVENT_KINDS = [
  'declared',
  'confirmed',
  'partial',
  'rejected',
  'corrected',
  'cancelled',
] as const;
export type PaymentEventKind = (typeof PAYMENT_EVENT_KINDS)[number];

export type PaymentStatus = 'DECLARED' | 'CONFIRMED' | 'PARTIAL' | 'REJECTED' | 'CANCELLED';

export interface PaymentEventView {
  id: string;
  kind: PaymentEventKind;
  actorId: string;
  amountCents: number | null;
  reason: string | null;
  createdAt: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  payerId: string;
  method: PaymentMethod;
  amountCents: number;
  declaredAt: string;
  currency: string;
  note: string | null;
  status: PaymentStatus;
  confirmedCents: number;
  createdAt: string;
  updatedAt: string;
  events: PaymentEventView[];
}

export type BookingBalanceState = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERPAID' | 'NO_EXPECTED';

export interface BookingBalance {
  bookingId: string;
  rideId: string;
  currency: string;
  expectedCents: number | null;
  receivedCents: number;
  outstandingCents: number | null;
  overpaidCents: number;
  state: BookingBalanceState;
  estimateVersion: number | null;
  payments: Payment[];
}

export const ROAD_EVENT_TYPES = ['OBSTRUCTION', 'ACCIDENT', 'WORKS', 'CLOSURE', 'HEAVY_TRAFFIC', 'DANGER'] as const;
export type RoadEventType = (typeof ROAD_EVENT_TYPES)[number];

export const ROAD_EVENT_STATUSES = ['ACTIVE', 'RESOLVED', 'EXPIRED', 'REMOVED'] as const;
export type RoadEventStatus = (typeof ROAD_EVENT_STATUSES)[number];

export interface RoadEvent {
  id: string;
  type: RoadEventType;
  label: string | null;
  description: string | null;
  severity: number | null;
  latitude: number;
  longitude: number;
  status: RoadEventStatus;
  expiresAt: string;
  confirmCount: number;
  resolveCount: number;
  createdAt: string;
  updatedAt: string;
  /** Presente apenas para o autor ou papéis admin (nunca em listas públicas). */
  reporterId?: string;
}

export const REPORT_TARGET_KINDS = ['road_event'] as const;
export type ReportTargetKind = (typeof REPORT_TARGET_KINDS)[number];

export const REPORT_STATUSES = ['OPEN', 'RESOLVED_DISMISSED', 'RESOLVED_UPHELD'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface Report {
  id: string;
  targetKind: ReportTargetKind;
  targetId: string;
  reason: string;
  status: ReportStatus;
  createdAt: string;
  handledAt: string | null;
  resolutionNote: string | null;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
}

export interface AdminUserOperational {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
  counts: { vehicles: number; ridesDriven: number; bookings: number; roadEvents: number };
}

export interface AdminStats {
  usersTotal: number;
  usersByStatus: Partial<Record<UserStatus, number>>;
  ridesTotal: number;
  roadEventsActive: number;
  reportsOpen: number;
}

export interface DashboardSummary {
  month: string;
  expensesCents: number;
  expensesByCategory: Partial<Record<ExpenseCategory, number>>;
  refuellingCents: number;
  vehicles: Array<{
    vehicleId: string;
    brand: string;
    model: string;
    odometerKm: number;
    consumptionL100: number | null;
    consumptionSource: 'computed' | 'declared' | 'insufficient';
  }>;
}

export type RecommendationKind = 'document_expiring' | 'document_expired' | 'maintenance_due' | 'consumption_up';

export interface DashboardRecommendation {
  kind: RecommendationKind;
  vehicleId: string;
  details: Record<string, string | number>;
}

export const NOTIFICATION_CATEGORIES = ['booking', 'payment', 'ride', 'road', 'system'] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  entityKind: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPref {
  category: NotificationCategory;
  emailEnabled: boolean;
  pushEnabled: boolean;
}

export const FAVORITE_TARGET_KINDS = ['station', 'ride'] as const;
export type FavoriteTargetKind = (typeof FAVORITE_TARGET_KINDS)[number];

export interface Favorite {
  targetKind: FavoriteTargetKind;
  targetId: string;
  createdAt: string;
}

export interface FavoritesList {
  stations: FuelStationSummary[];
  rides: Ride[];
}

export interface PriceAlert {
  id: string;
  stationId: string;
  stationName: string;
  fuelType: FuelType;
  thresholdPerLitre: number;
  currentPricePerLitre: number | null;
  active: boolean;
  lastNotifiedAt: string | null;
  createdAt: string;
}

export type DocumentStatus = 'valid' | 'expiring' | 'expired';

export interface VehicleDocument {
  id: string;
  vehicleId: string;
  type: DocumentType;
  issuerText: string | null;
  dueDate: string;
  alertDays: number;
  status: DocumentStatus;
  daysUntilDue: number;
  createdAt: string;
  updatedAt: string;
}
