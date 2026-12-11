import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Button } from '../components/ui';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

export default function NotFoundScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  return (
    <Screen contentStyle={styles.center}>
      <Text style={[styles.title, { color: colors.text }]}>404</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t('unexpectedError')}</Text>
      <Button title={t('continue')} onPress={() => router.replace('/')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center', gap: spacing.md },
  title: { fontSize: 56, fontWeight: '800' },
  subtitle: { fontSize: 16, textAlign: 'center', marginBottom: spacing.md },
});
