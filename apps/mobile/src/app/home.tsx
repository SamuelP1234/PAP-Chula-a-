import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type {
  AppNotification,
  AuthUser,
  DashboardRecommendation,
  DashboardSummary,
  RecommendationKind,
  Ride,
  Theme,
  Vehicle,
} from '@chula/shared-types';
import { isCommonPassword, passwordSchema } from '@chula/shared-validation';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import {
  Banner,
  Button,
  Card,
  MutedText,
  PasswordStrength,
  SectionTitle,
  StatusChip,
  TextField,
} from '../components/ui';
import { useAuth } from '../providers/auth';
import { formatDate, formatEur } from '../lib/garage';
import { useI18n, type TranslationKey } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

const REC_LABELS: Record<RecommendationKind, TranslationKey> = {
  document_expiring: 'recDocumentExpiring',
  document_expired: 'recDocumentExpired',
  maintenance_due: 'recMaintenanceDue',
  consumption_up: 'recConsumptionUp',
};

interface SessionSummary {
  id: string;
  deviceLabel: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
}

export default function HomeScreen(): React.JSX.Element {
  const { t, locale, setLocale } = useI18n();
  const { colors, preference, setPreference } = useAppTheme();
  const { status, user, authedFetch, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.profile.displayName ?? '');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const sessions = useQuery({
    queryKey: ['sessions'],
    queryFn: () => authedFetch<SessionSummary[]>('/users/me/sessions'),
    enabled: status === 'authenticated',
  });

  const dashboard = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => authedFetch<DashboardSummary>('/dashboard/summary'),
    enabled: status === 'authenticated',
  });
  const recommendations = useQuery({
    queryKey: ['dashboard-recommendations'],
    queryFn: () => authedFetch<DashboardRecommendation[]>('/dashboard/recommendations'),
    enabled: status === 'authenticated',
  });
  const vehiclesHome = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => authedFetch<Vehicle[]>('/vehicles'),
    enabled: status === 'authenticated',
  });
  const mainVehicle = (vehiclesHome.data ?? []).find((vehicle) => vehicle.isMain) ?? vehiclesHome.data?.[0];
  const lastRefuellingQuery = useQuery({
    queryKey: ['refuellings', mainVehicle?.id],
    queryFn: () =>
      authedFetch<Array<{ id: string; occurredAt: string; litres: number; totalCents: number }>>(
        `/vehicles/${mainVehicle?.id}/refuellings?limit=1`,
      ),
    enabled: status === 'authenticated' && mainVehicle !== undefined,
  });
  const myRidesQuery = useQuery({
    queryKey: ['rides-mine'],
    queryFn: () => authedFetch<{ driving: Ride[]; riding: Ride[] }>('/rides/mine'),
    enabled: status === 'authenticated',
  });
  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => authedFetch<AppNotification[]>('/notifications?limit=30'),
    enabled: status === 'authenticated',
  });

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  useEffect(() => {
    if (user) setName(user.profile.displayName);
  }, [user?.profile.displayName]);

  if (status === 'loading' || !user) {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  const saveProfile = async (): Promise<void> => {
    setFeedback(null);
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setFeedback({ kind: 'error', text: t('validationName') });
      return;
    }
    setSaving(true);
    try {
      const updated = await authedFetch<AuthUser>('/users/me', {
        method: 'PATCH',
        body: { displayName: trimmed },
      });
      setUser(updated);
      setFeedback({ kind: 'success', text: t('profileSaved') });
    } catch {
      setFeedback({ kind: 'error', text: t('unexpectedError') });
    } finally {
      setSaving(false);
    }
  };

  const changeTheme = async (theme: Theme): Promise<void> => {
    await setPreference(theme);
    try {
      const updated = await authedFetch<AuthUser>('/users/me', { method: 'PATCH', body: { theme } });
      setUser(updated);
    } catch {
      // Preferência local já aplicada; sincronização falha não bloqueia a UI.
    }
  };

  const changeLocale = async (next: 'pt-PT' | 'en'): Promise<void> => {
    await setLocale(next);
    try {
      const updated = await authedFetch<AuthUser>('/users/me', {
        method: 'PATCH',
        body: { locale: next },
      });
      setUser(updated);
    } catch {
      // Igual ao tema: mantém a preferência local.
    }
  };

  const revoke = async (session: SessionSummary): Promise<void> => {
    setFeedback(null);
    try {
      await authedFetch<void>(`/users/me/sessions/${session.id}`, { method: 'DELETE' });
      if (session.current) {
        await logout();
        router.replace('/');
        return;
      }
      await sessions.refetch();
      setFeedback({ kind: 'success', text: t('sessionRevoked') });
    } catch {
      setFeedback({ kind: 'error', text: t('unexpectedError') });
    }
  };

  const changePassword = async (): Promise<void> => {
    setFeedback(null);
    if (!passwordSchema.safeParse(newPassword).success) {
      setFeedback({
        kind: 'error',
        text: isCommonPassword(newPassword) ? t('passwordTooCommon') : t('validationPassword'),
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ kind: 'error', text: t('passwordMismatch') });
      return;
    }
    setChangingPassword(true);
    try {
      await authedFetch<void>('/users/me/password', {
        method: 'PATCH',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ kind: 'success', text: t('passwordChanged') });
    } catch (caught) {
      setFeedback({
        kind: 'error',
        text: caught instanceof Error ? caught.message : t('unexpectedError'),
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const deleteAccount = async (): Promise<void> => {
    setDeleting(true);
    setFeedback(null);
    try {
      await authedFetch<void>('/users/me', {
        method: 'DELETE',
        body: { password: deletePassword, confirmation: 'ELIMINAR' },
      });
      await logout();
      router.replace('/');
    } catch (caught) {
      setFeedback({
        kind: 'error',
        text: caught instanceof Error ? caught.message : t('unexpectedError'),
      });
    } finally {
      setDeleting(false);
    }
  };

  const doLogout = async (): Promise<void> => {
    await logout();
    router.replace('/');
  };

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.kicker, { color: colors.primary }]}>
            {new Date().getHours() < 12
              ? t('greetingMorning')
              : new Date().getHours() < 19
                ? t('greetingAfternoon')
                : t('greetingEvening')}
          </Text>
          <Text style={[styles.title, { color: colors.text }]}>{user.profile.displayName}</Text>
          <MutedText>{user.email}</MutedText>
        </View>
        <Button title={t('logout')} variant="ghost" onPress={() => void doLogout()} />
      </View>

      {feedback ? <Banner kind={feedback.kind}>{feedback.text}</Banner> : null}

      <Card>
        <SectionTitle>{t('garage')}</SectionTitle>
        <MutedText>{t('garageSubtitle')}</MutedText>
        <Button title={t('goToGarage')} onPress={() => router.push('/garage')} />
      </Card>

      <Card>
        <SectionTitle>{t('rides')}</SectionTitle>
        <Button title={t('openRides')} variant="secondary" onPress={() => router.push('/rides')} />
      </Card>

      <Card>
        <SectionTitle>{t('dashboard')}</SectionTitle>
        {dashboard.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {dashboard.data ? (
          <>
            <MutedText>
              {dashboard.data.month} · {t('monthTotal')}:{' '}
              {formatEur(dashboard.data.expensesCents + dashboard.data.refuellingCents, locale)}
            </MutedText>
            <MutedText>
              {t('fuelMonthLabel')}: {formatEur(dashboard.data.refuellingCents, locale)}
            </MutedText>
          </>
        ) : null}
        {mainVehicle ? (
          <MutedText>
            {t('vehicles')}: {(vehiclesHome.data ?? []).length} · {mainVehicle.brand} {mainVehicle.model}
          </MutedText>
        ) : null}
        {lastRefuellingQuery.data?.[0] ? (
          <MutedText>
            {t('lastRefuelling')}: {formatDate(lastRefuellingQuery.data[0].occurredAt, locale)} ·{' '}
            {lastRefuellingQuery.data[0].litres} L · {formatEur(lastRefuellingQuery.data[0].totalCents, locale)}
          </MutedText>
        ) : null}
        {(() => {
          const upcoming = [
            ...(myRidesQuery.data?.driving ?? []),
            ...(myRidesQuery.data?.riding ?? []),
          ]
            .filter((ride) => new Date(ride.departsAt).getTime() >= Date.now())
            .sort((a, b) => a.departsAt.localeCompare(b.departsAt))
            .slice(0, 2);
          return upcoming.length > 0 ? (
            upcoming.map((ride) => (
              <Pressable key={ride.id} onPress={() => router.push(`/rides/${ride.id}`)}>
                <MutedText>
                  {t('nextRides')}: {ride.stops[0]?.label} → {ride.stops.at(-1)?.label} ·{' '}
                  {formatDate(ride.departsAt, locale)}
                </MutedText>
              </Pressable>
            ))
          ) : (
            <MutedText>{t('noNextRides')}</MutedText>
          );
        })()}
        {(notificationsQuery.data ?? []).slice(0, 3).map((item) => (
          <Pressable key={item.id} onPress={() => router.push('/notifications')}>
            <MutedText>
              {item.readAt === null ? '• ' : ''}
              {item.title}
            </MutedText>
          </Pressable>
        ))}
        {(recommendations.data ?? []).map((item, index) => (
          <Pressable
            key={`${item.kind}-${item.vehicleId}-${index}`}
            onPress={() => router.push('/garage')}
          >
            <MutedText>
              {t(REC_LABELS[item.kind])}
              {'details' in item && typeof item.details.daysUntilDue === 'number'
                ? ` (${item.details.daysUntilDue} d)`
                : ''}
              {typeof item.details.latestL100 === 'number'
                ? ` (${item.details.latestL100} L/100 km)`
                : ''}
            </MutedText>
          </Pressable>
        ))}
        <SectionTitle>{t('quickActions')}</SectionTitle>
        <Button title={t('addRefuelling')} variant="secondary" onPress={() => router.push('/garage')} />
        <Button title={t('createRide')} variant="secondary" onPress={() => router.push('/rides/create')} />
        <Button title={t('openRoadwatch')} variant="secondary" onPress={() => router.push('/roadwatch')} />
        <Button title={t('openNotifications')} variant="secondary" onPress={() => router.push('/notifications')} />
      </Card>

      <Card>
        <SectionTitle>{t('fuelStations')}</SectionTitle>
        <MutedText>{t('fuelSubtitle')}</MutedText>
        <Button title={t('openFuel')} variant="secondary" onPress={() => router.push('/fuel')} />
      </Card>

      <Card>
        <View style={styles.rowBetween}>
          <SectionTitle>{t('profile')}</SectionTitle>
          <StatusChip
            ok={user.emailVerified}
            label={user.emailVerified ? t('emailVerified') : t('emailNotVerified')}
          />
        </View>
        <TextField label={t('displayName')} value={name} onChangeText={setName} />
        <Button title={saving ? t('saving') : t('save')} onPress={() => void saveProfile()} loading={saving} />
      </Card>

      <Card>
        <SectionTitle>{t('settings')}</SectionTitle>
        <MutedText>{t('theme')}</MutedText>
        <View style={styles.buttonRow}>
          {(
            [
              ['light', t('light')],
              ['dark', t('dark')],
              ['system', t('system')],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              title={label}
              variant={preference === value ? 'primary' : 'secondary'}
              onPress={() => void changeTheme(value)}
            />
          ))}
        </View>
        <MutedText>{t('language')}</MutedText>
        <View style={styles.buttonRow}>
          <Button
            title="Português"
            variant={locale === 'pt-PT' ? 'primary' : 'secondary'}
            onPress={() => void changeLocale('pt-PT')}
          />
          <Button
            title="English"
            variant={locale === 'en' ? 'primary' : 'secondary'}
            onPress={() => void changeLocale('en')}
          />
        </View>
      </Card>

      <Card>
        <SectionTitle>{t('sessions')}</SectionTitle>
        {sessions.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {sessions.isError ? <MutedText>{t('unexpectedError')}</MutedText> : null}
        {(sessions.data ?? []).map((session) => (
          <View key={session.id} style={[styles.session, { borderColor: colors.border }]}>
            <View style={styles.sessionText}>
              <Text style={[styles.sessionTitle, { color: colors.text }]}>
                {session.deviceLabel ?? 'Dispositivo'} {session.current ? `· ${t('currentSession')}` : ''}
              </Text>
              <MutedText>
                {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
                  new Date(session.lastUsedAt),
                )}
              </MutedText>
            </View>
            <Button title={t('revoke')} variant="ghost" onPress={() => void revoke(session)} />
          </View>
        ))}
      </Card>

      <Card>
        <SectionTitle>{t('changePasswordTitle')}</SectionTitle>
        <TextField
          label={t('currentPassword')}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
        <TextField
          label={t('newPassword')}
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          hint={t('passwordHint')}
        />
        <PasswordStrength
          password={newPassword}
          labels={[t('strengthWeak'), t('strengthFair'), t('strengthGood'), t('strengthStrong')]}
        />
        <TextField
          label={`${t('newPassword')} (2×)`}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Button
          title={t('changePasswordTitle')}
          variant="secondary"
          onPress={() => void changePassword()}
          loading={changingPassword}
        />
      </Card>

      <Card>
        <SectionTitle>{t('deleteAccount')}</SectionTitle>
        <MutedText>{t('deleteAccountHint')}</MutedText>
        <TextField
          label={t('password')}
          value={deletePassword}
          onChangeText={setDeletePassword}
          secureTextEntry
          autoCapitalize="none"
        />
        <Button
          title={t('deleteAccount')}
          variant="danger"
          onPress={() => void deleteAccount()}
          loading={deleting}
          disabled={deletePassword.length === 0}
        />
      </Card>

      <MutedText>{t('foundationNote')}</MutedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  headerText: { flex: 1, gap: spacing.xs },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  session: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderTopWidth: 1,
    paddingVertical: spacing.md,
  },
  sessionText: { flex: 1, gap: 2 },
  sessionTitle: { fontSize: 14, fontWeight: '600' },
});
