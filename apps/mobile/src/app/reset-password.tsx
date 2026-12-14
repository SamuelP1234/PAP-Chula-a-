import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { isCommonPassword, passwordSchema } from '@chula/shared-validation';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, PasswordStrength, TextField } from '../components/ui';
import { ApiClientError, apiRequest } from '../lib/api';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

export default function ResetPasswordScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ token?: string }>();
  const token = typeof params.token === 'string' ? params.token : undefined;
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (): Promise<void> => {
    setError(null);
    if (!token) {
      setError(t('verifyError'));
      return;
    }
    if (!passwordSchema.safeParse(password).success) {
      setError(isCommonPassword(password) ? t('passwordTooCommon') : t('validationPassword'));
      return;
    }
    if (password !== confirm) {
      setError(t('passwordMismatch'));
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { token, password },
      });
      setDone(true);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : t('verifyError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('resetTitle')}</Text>
      </View>

      {error ? <Banner kind="error">{error}</Banner> : null}
      {done ? <Banner kind="success">{t('resetSuccess')}</Banner> : null}

      {!done ? (
        <>
          <TextField
            label={t('newPassword')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            hint={t('passwordHint')}
          />
          <PasswordStrength
            password={password}
            labels={[t('strengthWeak'), t('strengthFair'), t('strengthGood'), t('strengthStrong')]}
          />
          <TextField
            label={`${t('newPassword')} (2×)`}
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <Button title={t('save')} onPress={() => void submit()} loading={loading} />
        </>
      ) : (
        <Button title={t('backToLogin')} onPress={() => router.replace('/login')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: spacing.xl, marginBottom: spacing.xl },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
});
