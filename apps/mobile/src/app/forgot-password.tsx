import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { emailSchema } from '@chula/shared-validation';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, TextField } from '../components/ui';
import { apiRequest } from '../lib/api';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

export default function ForgotPasswordScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (): Promise<void> => {
    setError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(t('validationEmail'));
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/auth/forgot-password', { method: 'POST', body: { email: parsed.data } });
      setSent(true);
    } catch {
      setError(t('unexpectedError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('resetPassword')}</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t('checkEmailBody')}</Text>
      </View>

      {error ? <Banner kind="error">{error}</Banner> : null}
      {sent ? <Banner kind="success">{t('checkEmailBody')}</Banner> : null}

      <TextField
        label={t('email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />

      {!sent ? (
        <Button title={t('sendReset')} onPress={() => void submit()} loading={loading} />
      ) : null}
      <View style={styles.links}>
        <Button title={t('backToLogin')} variant="ghost" onPress={() => router.replace('/login')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: spacing.xl, marginBottom: spacing.xl, gap: spacing.sm },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  links: { marginTop: spacing.lg },
});
