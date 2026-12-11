import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { AppNotification, NotificationCategory, NotificationPref } from '@chula/shared-types';
import { NOTIFICATION_CATEGORIES } from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, Card, MutedText, SectionTitle } from '../components/ui';
import { formatDate } from '../lib/garage';
import { useAuth } from '../providers/auth';
import { useI18n, type TranslationKey } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

const CATEGORY_LABELS: Record<NotificationCategory, TranslationKey> = {
  booking: 'rides',
  payment: 'declarePayment',
  ride: 'rides',
  road: 'roadwatch',
  system: 'appName',
};

export default function NotificationsScreen(): React.JSX.Element {
  const { t, locale } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => authedFetch<AppNotification[]>('/notifications?limit=30'),
    enabled: status === 'authenticated',
  });
  const prefsQuery = useQuery({
    queryKey: ['notification-prefs'],
    queryFn: () => authedFetch<NotificationPref[]>('/notifications/prefs'),
    enabled: status === 'authenticated',
  });

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  const invalidate = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    await queryClient.invalidateQueries({ queryKey: ['notification-prefs'] });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => authedFetch<AppNotification>(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: invalidate,
  });

  const updatePref = useMutation({
    mutationFn: (input: { category: NotificationCategory; emailEnabled?: boolean; pushEnabled?: boolean }) =>
      authedFetch<NotificationPref[]>('/notifications/prefs', { method: 'POST', body: input }),
    onSuccess: invalidate,
  });

  if (status === 'loading') {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  const prefs = prefsQuery.data ?? NOTIFICATION_CATEGORIES.map((category) => ({
    category,
    emailEnabled: true,
    pushEnabled: true,
  }));

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('notificationsTitle')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('notificationsTitle')}</Text>
        <Button title={t('back')} variant="ghost" onPress={() => router.replace('/home')} />
      </View>

      {listQuery.isError ? <Banner kind="error">{t('garageLoadError')}</Banner> : null}
      {listQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {listQuery.data?.length === 0 ? <MutedText>{t('noNotifications')}</MutedText> : null}

      {(listQuery.data ?? []).map((item) => (
        <Card key={item.id}>
          <Text style={[styles.itemTitle, { color: colors.text }]}>{item.title}</Text>
          <MutedText>{item.body}</MutedText>
          <MutedText>{formatDate(item.createdAt, locale)}</MutedText>
          {item.readAt === null ? (
            <Button title={t('markRead')} variant="secondary" onPress={() => markRead.mutate(item.id)} loading={markRead.isPending} />
          ) : null}
        </Card>
      ))}

      <Card>
        <SectionTitle>{t('notifPrefs')}</SectionTitle>
        {prefs.map((pref) => (
          <View key={pref.category} style={styles.prefRow}>
            <MutedText>{t(CATEGORY_LABELS[pref.category])}</MutedText>
            <View style={styles.selectorRow}>
              <Button
                title={`${t('emailChannel')}: ${pref.emailEnabled ? '✓' : '—'}`}
                variant={pref.emailEnabled ? 'primary' : 'secondary'}
                onPress={() => updatePref.mutate({ category: pref.category, emailEnabled: !pref.emailEnabled })}
              />
              <Button
                title={`${t('pushChannel')}: ${pref.pushEnabled ? '✓' : '—'}`}
                variant={pref.pushEnabled ? 'primary' : 'secondary'}
                onPress={() => updatePref.mutate({ category: pref.category, pushEnabled: !pref.pushEnabled })}
              />
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  itemTitle: { fontSize: 16, fontWeight: '700' },
  prefRow: { gap: spacing.xs, paddingVertical: spacing.xs },
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
