import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { loginSchema } from '@chula/shared-validation';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, TextField } from '../components/ui';
import { ApiClientError } from '../lib/api';
import { useAuth } from '../providers/auth';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

export default function LoginScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (): Promise<void> => {
    setError(null);
    setFieldError(null);
    setPasswordError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      if (firstIssue?.path[0] === 'password') {
        setPasswordError(t('validationPassword'));
      } else {
        setFieldError(t('validationEmail'));
      }
      return;
    }
    setLoading(true);
    try {
      await login(parsed.data.email, parsed.data.password);
      router.replace('/home');
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : t('unexpectedError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('signIn')}</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          {t('appName')} · {t('tagline')}
        </Text>
      </View>

      {error ? <Banner kind="error">{error}</Banner> : null}

      <TextField
        label={t('email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        placeholder="nome@exemplo.pt"
        error={fieldError ?? undefined}
        testID="login-email"
      />
      <TextField
        label={t('password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        testID="login-password"
        error={passwordError ?? undefined}
      />

      <Button title={t('signIn')} onPress={() => void submit()} loading={loading} />

      <View style={styles.links}>
        <Button
          title={t('forgotPassword')}
          variant="ghost"
          onPress={() => router.push('/forgot-password')}
        />
        <Button
          title={t('noAccount')}
          variant="ghost"
          onPress={() => router.replace('/register')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: spacing.xl, marginBottom: spacing.xl, gap: spacing.sm },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -1 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  links: { marginTop: spacing.lg, gap: spacing.xs },
});
