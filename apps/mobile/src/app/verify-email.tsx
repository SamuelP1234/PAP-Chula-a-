import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button } from '../components/ui';
import { apiRequest } from '../lib/api';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

type State = 'loading' | 'success' | 'error';

export default function VerifyEmailScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ token?: string }>();
  const token = typeof params.token === 'string' ? params.token : undefined;
  const [state, setState] = useState<State>('loading');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) {
      setState('error');
      return;
    }
    void apiRequest<{ verified: boolean }>('/auth/verify-email', {
      method: 'POST',
      body: { token },
    })
      .then(() => setState('success'))
      .catch(() => setState('error'));
  }, [token]);

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('verifyTitle')}</Text>
      </View>
      {state === 'loading' ? (
        <ActivityIndicator color={colors.primary} />
      ) : state === 'success' ? (
        <Banner kind="success">{t('verifySuccess')}</Banner>
      ) : (
        <Banner kind="error">{t('verifyError')}</Banner>
      )}
      {state !== 'loading' ? (
        <Button title={t('backToLogin')} onPress={() => router.replace('/login')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: spacing.xl, marginBottom: spacing.xl },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
});
