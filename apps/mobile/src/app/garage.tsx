import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type {
  ConsumptionSummary,
  DocumentType,
  Expense,
  ExpenseCategory,
  ExpenseListResponse,
  FuelType,
  MaintenanceRecord,
  Refuelling,
  Vehicle,
  VehicleDocument,
  VehicleType,
} from '@chula/shared-types';
import { DOCUMENT_TYPES, EXPENSE_CATEGORIES, FUEL_TYPES, VEHICLE_TYPES } from '@chula/shared-types';
import {
  documentSchema,
  formatPlate,
  expenseSchema,
  maintenanceSchema,
  refuellingSchema,
  vehicleSchema,
} from '@chula/shared-validation';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, Card, MutedText, SectionTitle, TextField } from '../components/ui';
import { ApiClientError } from '../lib/api';
import {
  dateInputToIso,
  formatDate,
  formatEur,
  parseKm,
  parseLitres,
  parseMoneyToCents,
  parsePricePerLitre,
  previewLitres,
  todayIsoDate,
} from '../lib/garage';
import { useAuth } from '../providers/auth';
import { useI18n, type TranslationKey } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

const FUEL_LABELS: Record<FuelType, TranslationKey> = {
  gasoline_95: 'fuelGasoline95',
  gasoline_98: 'fuelGasoline98',
  diesel: 'fuelDiesel',
  lpg: 'fuelLpg',
  electric: 'fuelElectric',
  other: 'fuelOther',
};

const VEHICLE_TYPE_LABELS: Record<VehicleType, TranslationKey> = {
  car: 'car',
  motorcycle: 'motorcycle',
  other: 'other',
};

const EXPENSE_LABELS: Record<ExpenseCategory, TranslationKey> = {
  fuel: 'expenseFuel',
  tolls: 'expenseTolls',
  maintenance: 'expenseMaintenance',
  insurance: 'docInsurance',
  tax: 'docIUC',
  inspection: 'docIPO',
  parking: 'other',
  washing: 'other',
  other: 'expenseOther',
};

const DOC_LABELS: Record<DocumentType, TranslationKey> = {
  IPO: 'docIPO',
  IUC: 'docIUC',
  INSURANCE: 'docInsurance',
  OTHER: 'docOther',
};

function Selector<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
  label: (option: T) => string;
}): React.JSX.Element {
  return (
    <View style={styles.selectorRow}>
      {options.map((option) => (
        <Button
          key={option}
          title={label(option)}
          variant={option === value ? 'primary' : 'secondary'}
          onPress={() => onChange(option)}
        />
      ))}
    </View>
  );
}

export default function GarageScreen(): React.JSX.Element {
  const { t, locale } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const queryClient = useQueryClient();

  const params = useLocalSearchParams<{
    stationText?: string;
    fuelType?: string;
    fuelStationId?: string;
    pricePerLitre?: string;
  }>();
  const paramFuelType =
    typeof params.fuelType === 'string' &&
    (FUEL_TYPES as readonly string[]).includes(params.fuelType)
      ? (params.fuelType as FuelType)
      : null;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Formulário de veículo
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [plate, setPlate] = useState('');
  const [vehicleKm, setVehicleKm] = useState('');
  const [declared, setDeclared] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('car');
  const [vehicleFuel, setVehicleFuel] = useState<FuelType>('gasoline_95');

  // Formulário de abastecimento
  const [refDate, setRefDate] = useState(todayIsoDate());
  const [refTotal, setRefTotal] = useState('');
  const [refPrice, setRefPrice] = useState(typeof params.pricePerLitre === 'string' ? params.pricePerLitre : '');
  const [refLitres, setRefLitres] = useState('');
  const [refKm, setRefKm] = useState('');
  const [refStation, setRefStation] = useState(typeof params.stationText === 'string' ? params.stationText : '');
  const [refFuel, setRefFuel] = useState<FuelType>(paramFuelType ?? 'gasoline_95');
  const [refStationId] = useState<string | null>(typeof params.fuelStationId === 'string' ? params.fuelStationId : null);
  const [fullTank, setFullTank] = useState(true);

  // Formulário de despesa
  const [expDate, setExpDate] = useState(todayIsoDate());
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('fuel');
  const [expNote, setExpNote] = useState('');

  // Formulário de manutenção
  const [maintKind, setMaintKind] = useState('');
  const [maintTitle, setMaintTitle] = useState('');
  const [maintAmount, setMaintAmount] = useState('');
  const [maintDate, setMaintDate] = useState(todayIsoDate());
  const [maintNextKm, setMaintNextKm] = useState('');

  // Formulário de documento
  const [docType, setDocType] = useState<DocumentType>('IPO');
  const [docDue, setDocDue] = useState(todayIsoDate());
  const [docIssuer, setDocIssuer] = useState('');

  const vehiclesQuery = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => authedFetch<Vehicle[]>('/vehicles'),
    enabled: status === 'authenticated',
  });

  const vehicles = vehiclesQuery.data ?? [];
  const selected = useMemo(
    () =>
      vehicles.find((vehicle) => vehicle.id === selectedId) ??
      vehicles.find((vehicle) => vehicle.isMain) ??
      vehicles[0] ??
      null,
    [vehicles, selectedId],
  );
  const selectedVehicleId = selected?.id ?? null;

  const refuellingsQuery = useQuery({
    queryKey: ['refuellings', selectedVehicleId],
    queryFn: () => authedFetch<Refuelling[]>(`/vehicles/${selectedVehicleId}/refuellings`),
    enabled: status === 'authenticated' && selectedVehicleId !== null,
  });

  const consumptionQuery = useQuery({
    queryKey: ['consumption', selectedVehicleId],
    queryFn: () => authedFetch<ConsumptionSummary>(`/vehicles/${selectedVehicleId}/consumption`),
    enabled: status === 'authenticated' && selectedVehicleId !== null,
  });

  const expensesQuery = useQuery({
    queryKey: ['expenses', selectedVehicleId],
    queryFn: () => authedFetch<ExpenseListResponse>(`/vehicles/${selectedVehicleId}/expenses`),
    enabled: status === 'authenticated' && selectedVehicleId !== null,
  });

  const maintenanceQuery = useQuery({
    queryKey: ['maintenance', selectedVehicleId],
    queryFn: () => authedFetch<MaintenanceRecord[]>(`/vehicles/${selectedVehicleId}/maintenance`),
    enabled: status === 'authenticated' && selectedVehicleId !== null,
  });

  const documentsQuery = useQuery({
    queryKey: ['documents', selectedVehicleId],
    queryFn: () => authedFetch<VehicleDocument[]>(`/vehicles/${selectedVehicleId}/documents`),
    enabled: status === 'authenticated' && selectedVehicleId !== null,
  });

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  useEffect(() => {
    if (selectedVehicleId && selectedId !== selectedVehicleId) setSelectedId(selectedVehicleId);
    if (selected && paramFuelType === null) setRefFuel(selected.fuelType);
  }, [selectedVehicleId]);

  const fail = (error: unknown): void => {
    setFeedback({
      kind: 'error',
      text: error instanceof ApiClientError ? error.message : t('unexpectedError'),
    });
  };

  const invalidateGarage = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: ['vehicles'] });
    await queryClient.invalidateQueries({ queryKey: ['refuellings', selectedVehicleId] });
    await queryClient.invalidateQueries({ queryKey: ['consumption', selectedVehicleId] });
    await queryClient.invalidateQueries({ queryKey: ['expenses', selectedVehicleId] });
    await queryClient.invalidateQueries({ queryKey: ['maintenance', selectedVehicleId] });
    await queryClient.invalidateQueries({ queryKey: ['documents', selectedVehicleId] });
  };

  const createVehicle = useMutation({
    mutationFn: async () => {
      const yearValue = parseKm(year);
      const kmValue = vehicleKm.trim() === '' ? undefined : parseKm(vehicleKm);
      const declaredValue =
        declared.trim() === '' ? undefined : Number(declared.trim().replace(',', '.'));
      const candidate = {
        type: vehicleType,
        brand: brand.trim(),
        model: model.trim(),
        year: yearValue ?? Number.NaN,
        fuelType: vehicleFuel,
        plate: formatPlate(plate),
        ...(kmValue !== undefined ? { odometerKm: kmValue } : {}),
        ...(declaredValue !== undefined && Number.isFinite(declaredValue)
          ? { consumptionL100Declared: declaredValue }
          : {}),
        isMain: vehicles.length === 0,
      };
      if (!vehicleSchema.safeParse(candidate).success) {
        throw new Error(t('requiredFields'));
      }
      return authedFetch<Vehicle>('/vehicles', { method: 'POST', body: candidate });
    },
    onSuccess: async (created) => {
      setFeedback({ kind: 'success', text: t('vehicleSaved') });
      setBrand('');
      setModel('');
      setYear('');
      setPlate('');
      setVehicleKm('');
      setDeclared('');
      setShowVehicleForm(false);
      setSelectedId(created.id);
      await invalidateGarage();
    },
    onError: fail,
  });

  const setMain = useMutation({
    mutationFn: (vehicleId: string) =>
      authedFetch<Vehicle>(`/vehicles/${vehicleId}/main`, { method: 'POST' }),
    onSuccess: async () => {
      setFeedback({ kind: 'success', text: t('savedGeneric') });
      await invalidateGarage();
    },
    onError: fail,
  });

  const parsedTotal = parseMoneyToCents(refTotal);
  const parsedPrice = parsePricePerLitre(refPrice);
  const parsedLitres = parseLitres(refLitres);
  const preview = previewLitres(parsedTotal, parsedPrice);
  const previewTotalCents =
    parsedTotal === null && parsedPrice !== null && parsedLitres !== null
      ? Math.round(parsedPrice * parsedLitres * 100)
      : null;
  const previewPrice =
    parsedPrice === null && parsedTotal !== null && parsedLitres !== null
      ? Math.round((parsedTotal / 100 / parsedLitres) * 1000) / 1000
      : null;
  const consumption = consumptionQuery.data;

  const createRefuelling = useMutation({
    mutationFn: async () => {
      if (!selectedVehicleId) throw new Error(t('requiredFields'));
      const odometerKm = parseKm(refKm);
      const occurredAt = dateInputToIso(refDate);
      const providedCount = [parsedTotal, parsedPrice, parsedLitres].filter(
        (value) => value !== null,
      ).length;
      if (odometerKm === null || occurredAt === null || providedCount < 2) {
        throw new Error(t('requiredFields'));
      }
      const candidate = {
        occurredAt,
        ...(refStation.trim() ? { stationText: refStation.trim() } : {}),
        ...(refStationId ? { fuelStationId: refStationId } : {}),
        fuelType: refFuel,
        ...(parsedTotal !== null ? { totalCents: parsedTotal } : {}),
        ...(parsedPrice !== null ? { pricePerLitreEur: parsedPrice } : {}),
        ...(parsedLitres !== null ? { litres: parsedLitres } : {}),
        odometerKm,
        isFullTank: fullTank,
        sourceOfPrice: 'declared' as const,
      };
      if (!refuellingSchema.safeParse(candidate).success) throw new Error(t('requiredFields'));
      return authedFetch<Refuelling>(`/vehicles/${selectedVehicleId}/refuellings`, {
        method: 'POST',
        body: candidate,
      });
    },
    onSuccess: async () => {
      setFeedback({ kind: 'success', text: t('savedGeneric') });
      setRefTotal('');
      setRefPrice('');
      setRefLitres('');
      setRefKm('');
      setRefStation('');
      await invalidateGarage();
    },
    onError: fail,
  });

  const createExpense = useMutation({
    mutationFn: async () => {
      if (!selectedVehicleId) throw new Error(t('requiredFields'));
      const amountCents = parseMoneyToCents(expAmount);
      const occurredAt = dateInputToIso(expDate);
      if (amountCents === null || occurredAt === null) throw new Error(t('requiredFields'));
      const candidate = {
        category: expCategory,
        amountCents,
        occurredAt,
        ...(expNote.trim() ? { note: expNote.trim() } : {}),
      };
      if (!expenseSchema.safeParse(candidate).success) throw new Error(t('requiredFields'));
      return authedFetch<Expense>(`/vehicles/${selectedVehicleId}/expenses`, {
        method: 'POST',
        body: candidate,
      });
    },
    onSuccess: async () => {
      setFeedback({ kind: 'success', text: t('savedGeneric') });
      setExpAmount('');
      setExpNote('');
      await invalidateGarage();
    },
    onError: fail,
  });

  const createMaintenance = useMutation({
    mutationFn: async () => {
      if (!selectedVehicleId) throw new Error(t('requiredFields'));
      const amountCentsRaw = parseMoneyToCents(maintAmount);
      const occurredAt = dateInputToIso(maintDate);
      const nextKm = maintNextKm.trim() === '' ? undefined : parseKm(maintNextKm);
      if (amountCentsRaw === null || occurredAt === null) throw new Error(t('requiredFields'));
      const candidate = {
        kind: maintKind.trim(),
        title: maintTitle.trim(),
        amountCents: amountCentsRaw,
        occurredAt,
        ...(nextKm !== null && nextKm !== undefined ? { nextKm } : {}),
      };
      if (!maintenanceSchema.safeParse(candidate).success) throw new Error(t('requiredFields'));
      return authedFetch<MaintenanceRecord>(`/vehicles/${selectedVehicleId}/maintenance`, {
        method: 'POST',
        body: candidate,
      });
    },
    onSuccess: async () => {
      setFeedback({ kind: 'success', text: t('savedGeneric') });
      setMaintKind('');
      setMaintTitle('');
      setMaintAmount('');
      setMaintNextKm('');
      await invalidateGarage();
    },
    onError: fail,
  });

  const createDocument = useMutation({
    mutationFn: async () => {
      if (!selectedVehicleId) throw new Error(t('requiredFields'));
      const due = dateInputToIso(docDue);
      if (due === null) throw new Error(t('requiredFields'));
      const candidate = {
        type: docType,
        ...(docIssuer.trim() ? { issuerText: docIssuer.trim() } : {}),
        dueDate: due,
        alertDays: 30,
      };
      if (!documentSchema.safeParse(candidate).success) throw new Error(t('requiredFields'));
      return authedFetch<VehicleDocument>(`/vehicles/${selectedVehicleId}/documents`, {
        method: 'POST',
        body: candidate,
      });
    },
    onSuccess: async () => {
      setFeedback({ kind: 'success', text: t('savedGeneric') });
      setDocIssuer('');
      await invalidateGarage();
    },
    onError: fail,
  });

  if (status === 'loading') {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  const consumptionText = consumption
    ? consumption.insufficientData
      ? `${t('declared')}: ${consumption.declaredL100 ?? '—'} L/100 km`
      : `${t('average')}: ${consumption.computed.averageL100} L/100 km (${consumption.computed.sampleCount} ${t('samples')})`
    : '—';

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('garage')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('garage')}</Text>
        <MutedText>{t('garageSubtitle')}</MutedText>
        <Button title={t('back')} variant="ghost" onPress={() => router.replace('/home')} />
      </View>

      {feedback ? <Banner kind={feedback.kind}>{feedback.text}</Banner> : null}
      {vehiclesQuery.isError ? <Banner kind="error">{t('garageLoadError')}</Banner> : null}

      <Card>
        <SectionTitle>{t('vehicles')}</SectionTitle>
        {vehiclesQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {!vehiclesQuery.isLoading && vehicles.length === 0 ? <MutedText>{t('noVehicles')}</MutedText> : null}
        {vehicles.map((vehicle) => (
          <View key={vehicle.id} style={[styles.rowItem, { borderColor: colors.border }]}>
            <View style={styles.rowText}>
              <Text style={[styles.itemTitle, { color: colors.text }]}>
                {vehicle.brand} {vehicle.model} · {vehicle.plateMasked}
                {vehicle.isMain ? ` · ${t('mainVehicle')}` : ''}
              </Text>
              <MutedText>
                {vehicle.year} · {t(FUEL_LABELS[vehicle.fuelType])} · {vehicle.odometerKm} km
              </MutedText>
            </View>
            <Button
              title={vehicle.id === selectedVehicleId ? t('vehicles') : t('continue')}
              variant={vehicle.id === selectedVehicleId ? 'primary' : 'secondary'}
              onPress={() => setSelectedId(vehicle.id)}
            />
            {!vehicle.isMain ? (
              <Button
                title={t('setMain')}
                variant="ghost"
                onPress={() => setMain.mutate(vehicle.id)}
                loading={setMain.isPending}
              />
            ) : null}
          </View>
        ))}

        {!showVehicleForm ? (
          <Button title={t('addVehicle')} onPress={() => setShowVehicleForm(true)} />
        ) : (
          <View style={styles.form}>
            <TextField label={t('brand')} value={brand} onChangeText={setBrand} testID="vehicle-brand" />
            <TextField label={t('model')} value={model} onChangeText={setModel} testID="vehicle-model" />
            <TextField label={t('year')} value={year} onChangeText={setYear} keyboardType="number-pad" testID="vehicle-year" />
            <TextField label={t('plate')} value={plate} onChangeText={(value) => setPlate(formatPlate(value))} autoCapitalize="characters" placeholder="AA-00-AA" testID="vehicle-plate" />
            <TextField label={t('odometer')} value={vehicleKm} onChangeText={setVehicleKm} keyboardType="number-pad" />
            <TextField label={t('declaredConsumption')} value={declared} onChangeText={setDeclared} keyboardType="decimal-pad" />
            <MutedText>{t('vehicleType')}</MutedText>
            <Selector
              options={VEHICLE_TYPES}
              value={vehicleType}
              onChange={setVehicleType}
              label={(option) => t(VEHICLE_TYPE_LABELS[option])}
            />
            <MutedText>{t('fuel')}</MutedText>
            <Selector
              options={FUEL_TYPES}
              value={vehicleFuel}
              onChange={setVehicleFuel}
              label={(option) => t(FUEL_LABELS[option])}
            />
            <Button
              title={t('saveVehicle')}
              onPress={() => createVehicle.mutate()}
              loading={createVehicle.isPending}
            />
            <Button title={t('cancel')} variant="ghost" onPress={() => setShowVehicleForm(false)} />
          </View>
        )}
      </Card>

      {selected ? (
        <>
          <Card>
            <SectionTitle>{t('consumption')}</SectionTitle>
            {consumptionQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
            <Text style={[styles.bigNumber, { color: colors.text }]}>{consumptionText}</Text>
            {consumption?.insufficientData ? (
              <MutedText>{t('insufficientData')}</MutedText>
            ) : (
              <MutedText>
                {t('computed')} · {consumption?.computed.totalDistanceKm ?? 0} km ·{' '}
                {formatEur(consumption?.computed.totalCostCents ?? 0, locale)}
              </MutedText>
            )}
            {(refuellingsQuery.data ?? []).slice(0, 5).map((item) => (
              <MutedText key={item.id}>
                {formatDate(item.occurredAt, locale)} · {item.litres} L · {formatEur(item.totalCents, locale)}
                {item.isFullTank ? ' · full' : ''}
              </MutedText>
            ))}
          </Card>

          <Card>
            <SectionTitle>{t('addRefuelling')}</SectionTitle>
            <TextField label={t('dateField')} value={refDate} onChangeText={setRefDate} placeholder="AAAA-MM-DD" />
            <TextField label={t('totalPaid')} value={refTotal} onChangeText={setRefTotal} keyboardType="decimal-pad" testID="ref-total" />
            <TextField label={t('pricePerLitre')} value={refPrice} onChangeText={setRefPrice} keyboardType="decimal-pad" testID="ref-price" />
            <TextField label={t('litresField')} value={refLitres} onChangeText={setRefLitres} keyboardType="decimal-pad" testID="ref-litres" />
            <TextField label={t('odometer')} value={refKm} onChangeText={setRefKm} keyboardType="number-pad" testID="ref-km" />
            <TextField label={t('stationOptional')} value={refStation} onChangeText={setRefStation} />
            <MutedText>{t('fuel')}</MutedText>
            <Selector
              options={FUEL_TYPES}
              value={refFuel}
              onChange={setRefFuel}
              label={(option) => t(FUEL_LABELS[option])}
            />
            <Button
              title={`${t('fullTank')}: ${fullTank ? '✓' : '—'}`}
              variant={fullTank ? 'primary' : 'secondary'}
              onPress={() => setFullTank((current) => !current)}
            />
            {preview !== null ? (
              <MutedText>
                {t('litresCalculated')}: {preview} L
              </MutedText>
            ) : previewTotalCents !== null ? (
              <MutedText>
                {t('derivedTotal')}: {formatEur(previewTotalCents, locale)}
              </MutedText>
            ) : previewPrice !== null ? (
              <MutedText>
                {t('derivedPrice')}: {previewPrice.toFixed(3)} {t('pricePerLitreShort')}
              </MutedText>
            ) : null}
            <Button
              title={t('addRefuelling')}
              onPress={() => createRefuelling.mutate()}
              loading={createRefuelling.isPending}
            />
          </Card>

          <Card>
            <SectionTitle>{t('expenses')}</SectionTitle>
            <MutedText>
              {t('totalSpent')}: {formatEur(expensesQuery.data?.totals.totalCents ?? 0, locale)}
            </MutedText>
            {(expensesQuery.data?.data ?? []).slice(0, 5).map((item) => (
              <MutedText key={item.id}>
                {formatDate(item.occurredAt, locale)} · {t(EXPENSE_LABELS[item.category])} ·{' '}
                {formatEur(item.amountCents, locale)}
              </MutedText>
            ))}
            <View style={styles.form}>
              <TextField label={t('dateField')} value={expDate} onChangeText={setExpDate} />
              <TextField label={t('amount')} value={expAmount} onChangeText={setExpAmount} keyboardType="decimal-pad" />
              <TextField label={t('noteOptional')} value={expNote} onChangeText={setExpNote} />
              <MutedText>{t('category')}</MutedText>
              <Selector
                options={EXPENSE_CATEGORIES}
                value={expCategory}
                onChange={setExpCategory}
                label={(option) => t(EXPENSE_LABELS[option])}
              />
              <Button title={t('addExpense')} onPress={() => createExpense.mutate()} loading={createExpense.isPending} />
            </View>
          </Card>

          <Card>
            <SectionTitle>{t('maintenance')}</SectionTitle>
            {(maintenanceQuery.data ?? []).slice(0, 5).map((item) => (
              <MutedText key={item.id}>
                {formatDate(item.occurredAt, locale)} · {item.title} · {formatEur(item.amountCents, locale)}
              </MutedText>
            ))}
            <View style={styles.form}>
              <TextField label={t('kindField')} value={maintKind} onChangeText={setMaintKind} />
              <TextField label={t('titleField')} value={maintTitle} onChangeText={setMaintTitle} />
              <TextField label={t('amount')} value={maintAmount} onChangeText={setMaintAmount} keyboardType="decimal-pad" />
              <TextField label={t('dateField')} value={maintDate} onChangeText={setMaintDate} />
              <TextField label={`${t('odometer')} (${t('other')})`} value={maintNextKm} onChangeText={setMaintNextKm} keyboardType="number-pad" />
              <Button title={t('addMaintenance')} onPress={() => createMaintenance.mutate()} loading={createMaintenance.isPending} />
            </View>
          </Card>

          <Card>
            <SectionTitle>{t('documents')}</SectionTitle>
            {(documentsQuery.data ?? []).map((item) => (
              <MutedText key={item.id}>
                {t(DOC_LABELS[item.type])} · {formatDate(item.dueDate, locale)} ·{' '}
                {item.status === 'valid' ? t('valid') : item.status === 'expiring' ? t('expiring') : t('expired')}
              </MutedText>
            ))}
            <View style={styles.form}>
              <MutedText>{t('category')}</MutedText>
              <Selector
                options={DOCUMENT_TYPES}
                value={docType}
                onChange={setDocType}
                label={(option) => t(DOC_LABELS[option])}
              />
              <TextField label={t('dueDate')} value={docDue} onChangeText={setDocDue} />
              <TextField label={t('issuerOptional')} value={docIssuer} onChangeText={setDocIssuer} />
              <Button title={t('addDocument')} onPress={() => createDocument.mutate()} loading={createDocument.isPending} />
            </View>
          </Card>
        </>
      ) : null}

      <MutedText>{t('foundationNoteGarage')}</MutedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  rowItem: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    borderTopWidth: 1,
    paddingVertical: spacing.md,
  },
  rowText: { flex: 1, minWidth: 180, gap: 2 },
  itemTitle: { fontSize: 15, fontWeight: '700' },
  form: { marginTop: spacing.md, gap: spacing.xs },
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  bigNumber: { fontSize: 20, fontWeight: '800', marginVertical: spacing.sm },
});
