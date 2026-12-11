import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { HealthResponse } from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, Card, MutedText, StatusChip } from '../components/ui';
import { API_URL, apiRequest } from '../lib/api';
import { useAuth } from '../providers/auth';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

export default function IndexScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const { status, user } = useAuth();
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => apiRequest<HealthResponse>('/health'),
    refetchInterval: 30_000,
    retry: 1,
  });

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={[styles.kicker, { color: colors.primary }]}>PAP · EPVC · 2026/2027</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('appName')}</Text>
        <Text style={[styles.tagline, { color: colors.text }]}>{t('tagline')}</Text>
        <Text style={[styles.intro, { color: colors.textMuted }]}>{t('intro')}</Text>
      </View>

      <Card>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t('apiStatus')}</Text>
          {health.isFetching ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <StatusChip
              ok={health.data?.status === 'ok'}
              label={health.data?.status === 'ok' ? t('online') : t('offline')}
            />
          )}
        </View>
        {health.isError ? (
          <Banner kind="error">
            {t('networkHint', { url: API_URL })}
          </Banner>
        ) : (
          <MutedText>
            {t('database')}: {health.data?.checks.database ?? '—'} · v{health.data?.version ?? '—'}
          </MutedText>
        )}
        <Button
          title={t('checkAgain')}
          variant="secondary"
          onPress={() => void health.refetch()}
          loading={health.isFetching}
        />
      </Card>

      {status === 'loading' ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : status === 'authenticated' && user ? (
        <Card>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            {user.profile.displayName || user.email}
          </Text>
          <MutedText>{user.email}</MutedText>
          <Button title={t('continue')} onPress={() => router.push('/home')} />
        </Card>
      ) : (
        <View style={styles.actions}>
          <Button title={t('signIn')} onPress={() => router.push('/login')} />
          <Button title={t('signUp')} variant="secondary" onPress={() => router.push('/register')} />
        </View>
      )}

      <MutedText>{t('foundationNote')}</MutedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm, marginBottom: spacing.xl, marginTop: spacing.lg },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 42, fontWeight: '800', letterSpacing: -1.5 },
  tagline: { fontSize: 20, fontWeight: '600', lineHeight: 28 },
  intro: { fontSize: 15, lineHeight: 23, marginTop: spacing.sm },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actions: { gap: spacing.sm, marginVertical: spacing.md },
  loading: { marginVertical: spacing.xl },
});
