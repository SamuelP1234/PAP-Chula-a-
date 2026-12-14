import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { isCommonPassword, registerSchema } from '@chula/shared-validation';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, PasswordStrength, TextField } from '../components/ui';
import { ApiClientError } from '../lib/api';
import { useAuth } from '../providers/auth';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

export default function RegisterScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const { register } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (): Promise<void> => {
    setError(null);
    const parsed = registerSchema.safeParse({ email, password, displayName });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.path[0] === 'password'
          ? isCommonPassword(password)
            ? t('passwordTooCommon')
            : t('validationPassword')
          : parsed.error.issues[0]?.path[0] === 'displayName'
            ? t('validationName')
            : t('validationEmail'),
      );
      return;
    }
    if (password !== confirm) {
      setError(t('passwordMismatch'));
      return;
    }

    setLoading(true);
    try {
      await register(parsed.data);
      setDone(true);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : t('unexpectedError'));
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <Screen>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>{t('checkEmailTitle')}</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t('checkEmailBody')}</Text>
        </View>
        <Banner kind="success">{t('checkEmailBody')}</Banner>
        <Button title={t('backToLogin')} onPress={() => router.replace('/login')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{t('createAccount')}</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t('tagline')}</Text>
      </View>

      {error ? <Banner kind="error">{error}</Banner> : null}

      <TextField
        label={t('displayName')}
        value={displayName}
        onChangeText={setDisplayName}
        autoComplete="name"
        textContentType="name"
        hint={t('nameHint')}
        testID="register-name"
      />
      <TextField
        label={t('email')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        testID="register-email"
      />
      <TextField
        label={t('password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        hint={t('passwordHint')}
        testID="register-password"
      />
      <PasswordStrength
        password={password}
        labels={[t('strengthWeak'), t('strengthFair'), t('strengthGood'), t('strengthStrong')]}
      />
      <TextField
        label={`${t('password')} (2×)`}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        testID="register-password-confirm"
      />

      <Button title={t('createAccount')} onPress={() => void submit()} loading={loading} />

      <View style={styles.links}>
        <Button
          title={t('alreadyHaveAccount')}
          variant="ghost"
          onPress={() => router.replace('/login')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: spacing.xl, marginBottom: spacing.xl, gap: spacing.sm },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -1 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  links: { marginTop: spacing.lg },
});
