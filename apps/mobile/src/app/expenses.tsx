import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type {
  DashboardSummary,
  Expense,
  ExpenseCategory,
  ExpenseListResponse,
  Vehicle,
} from '@chula/shared-types';
import { EXPENSE_CATEGORIES } from '@chula/shared-types';
import { expenseSchema } from '@chula/shared-validation';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, Card, MutedText, SectionTitle, TextField } from '../components/ui';
import { ApiClientError } from '../lib/api';
import { dateInputToIso, formatDate, formatEur, parseMoneyToCents, todayIsoDate } from '../lib/garage';
import { useAuth } from '../providers/auth';
import { useI18n, type TranslationKey } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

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

function monthKey(offsetMonths: number): string {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offsetMonths, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export default function ExpensesScreen(): React.JSX.Element {
  const { t, locale } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const queryClient = useQueryClient();

  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [category, setCategory] = useState<ExpenseCategory>('other');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIsoDate());
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const vehiclesQuery = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => authedFetch<Vehicle[]>('/vehicles'),
    enabled: status === 'authenticated',
  });
  const vehicles = vehiclesQuery.data ?? [];
  const selected = useMemo(
    () =>
      vehicles.find((vehicle) => vehicle.id === vehicleId) ??
      vehicles.find((vehicle) => vehicle.isMain) ??
      vehicles[0] ??
      null,
    [vehicles, vehicleId],
  );

  const expensesQuery = useQuery({
    queryKey: ['expenses', selected?.id],
    queryFn: () => authedFetch<ExpenseListResponse>(`/vehicles/${selected?.id}/expenses?limit=50`),
    enabled: status === 'authenticated' && selected !== null,
  });

  const currentMonth = monthKey(0);
  const previousMonth = monthKey(-1);
  const currentSummary = useQuery({
    queryKey: ['dashboard-summary', currentMonth],
    queryFn: () => authedFetch<DashboardSummary>(`/dashboard/summary?month=${currentMonth}`),
    enabled: status === 'authenticated',
  });
  const previousSummary = useQuery({
    queryKey: ['dashboard-summary', previousMonth],
    queryFn: () => authedFetch<DashboardSummary>(`/dashboard/summary?month=${previousMonth}`),
    enabled: status === 'authenticated',
  });

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  const monthTotal = (summary: DashboardSummary | undefined): number =>
    summary ? summary.expensesCents + summary.refuellingCents : 0;
  const difference = monthTotal(currentSummary.data) - monthTotal(previousSummary.data);

  const createExpense = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error(t('requiredFields'));
      const amountCents = parseMoneyToCents(amount);
      const occurredAt = dateInputToIso(date);
      if (amountCents === null || occurredAt === null) throw new Error(t('requiredFields'));
      const candidate = {
        category,
        amountCents,
        occurredAt,
        ...(note.trim() ? { note: note.trim() } : {}),
      };
      if (!expenseSchema.safeParse(candidate).success) throw new Error(t('requiredFields'));
      return authedFetch<Expense>(`/vehicles/${selected.id}/expenses`, { method: 'POST', body: candidate });
    },
    onSuccess: async () => {
      setFeedback({ kind: 'success', text: t('savedGeneric') });
      setAmount('');
      setNote('');
      await queryClient.invalidateQueries({ queryKey: ['expenses', selected?.id] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (caught) => {
      setFeedback({
        kind: 'error',
        text: caught instanceof ApiClientError ? caught.message : t('unexpectedError'),
      });
    },
  });

  if (status === 'loading') {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  const totals = expensesQuery.data?.totals;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('expenses')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('expenses')}</Text>
        <Button title={t('back')} variant="ghost" onPress={() => router.replace('/home')} />
      </View>

      {feedback ? <Banner kind={feedback.kind}>{feedback.text}</Banner> : null}

      <Card>
        <SectionTitle>{t('monthTotal')}</SectionTitle>
        {currentSummary.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        <MutedText>
          {currentMonth}: {formatEur(monthTotal(currentSummary.data), locale)}
        </MutedText>
        <MutedText>
          {t('previousMonth')} ({previousMonth}): {formatEur(monthTotal(previousSummary.data), locale)}
        </MutedText>
        <MutedText>
          {t('monthDifference')}: {difference > 0 ? '+' : ''}
          {formatEur(difference, locale)}
        </MutedText>
        <MutedText>
          {t('fuelMonthLabel')}: {formatEur(currentSummary.data?.refuellingCents ?? 0, locale)}
        </MutedText>
      </Card>

      <Card>
        <SectionTitle>{t('vehicles')}</SectionTitle>
        {vehiclesQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {vehicles.length === 0 ? <MutedText>{t('noVehicles')}</MutedText> : null}
        <View style={styles.selectorRow}>
          {vehicles.map((vehicle) => (
            <Button
              key={vehicle.id}
              title={`${vehicle.brand} ${vehicle.model}`}
              variant={vehicle.id === selected?.id ? 'primary' : 'secondary'}
              onPress={() => setVehicleId(vehicle.id)}
            />
          ))}
        </View>
        {selected ? (
          <>
            <MutedText>
              {t('totalSpent')}: {formatEur(totals?.totalCents ?? 0, locale)}
            </MutedText>
            {(expensesQuery.data?.data ?? []).slice(0, 20).map((item) => (
              <MutedText key={item.id}>
                {formatDate(item.occurredAt, locale)} · {t(EXPENSE_LABELS[item.category])} ·{' '}
                {formatEur(item.amountCents, locale)}
                {item.refuellingId ? ` · ${t('autoExpense')}` : ''}
                {item.note ? ` · ${item.note}` : ''}
              </MutedText>
            ))}
          </>
        ) : null}
      </Card>

      {selected ? (
        <Card>
          <SectionTitle>{t('addExpense')}</SectionTitle>
          <TextField label={t('dateField')} value={date} onChangeText={setDate} />
          <TextField label={t('amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" testID="expense-amount" />
          <TextField label={t('noteOptional')} value={note} onChangeText={setNote} />
          <MutedText>{t('category')}</MutedText>
          <View style={styles.selectorRow}>
            {EXPENSE_CATEGORIES.map((option) => (
              <Button
                key={option}
                title={t(EXPENSE_LABELS[option])}
                variant={option === category ? 'primary' : 'secondary'}
                onPress={() => setCategory(option)}
              />
            ))}
          </View>
          <Button title={t('addExpense')} onPress={() => createExpense.mutate()} loading={createExpense.isPending} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
});
