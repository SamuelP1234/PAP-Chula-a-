import { useQuery } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppNotification } from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { useAuth } from '../providers/auth';
import { useI18n, type TranslationKey } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

interface TabDef {
  href: string;
  labelKey: TranslationKey;
  activeWhen: (pathname: string) => boolean;
}

const TABS: TabDef[] = [
  { href: '/home', labelKey: 'tabHome', activeWhen: (p) => p === '/home' },
  { href: '/rides', labelKey: 'rides', activeWhen: (p) => p.startsWith('/rides') },
  { href: '/map', labelKey: 'tabMap', activeWhen: (p) => p === '/map' || p === '/fuel' },
  { href: '/expenses', labelKey: 'expenses', activeWhen: (p) => p === '/expenses' },
  { href: '/garage', labelKey: 'garage', activeWhen: (p) => p === '/garage' },
];

const PUBLIC_PATHS = ['/', '/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];

/**
 * Barra inferior persistente (sem mover nenhuma rota): visível apenas com
 * sessão iniciada e fora dos ecrãs públicos de autenticação.
 */
export function BottomTabBar(): React.JSX.Element | null {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => authedFetch<AppNotification[]>('/notifications?limit=30'),
    enabled: status === 'authenticated',
    staleTime: 60_000,
  });
  const unread = (notificationsQuery.data ?? []).filter((item) => item.readAt === null).length;

  if (status !== 'authenticated' || PUBLIC_PATHS.includes(pathname)) return null;

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: Math.max(insets.bottom, spacing.sm) },
      ]}
    >
      {TABS.map((tab) => {
        const active = tab.activeWhen(pathname);
        const label = `${t(tab.labelKey)}${tab.href === '/home' && unread > 0 ? ` (${unread})` : ''}`;
        return (
          <Pressable
            key={tab.href}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={label}
            onPress={() => {
              if (!active) router.navigate(tab.href as never);
            }}
            style={styles.tab}
          >
            <Text
              style={[
                styles.label,
                { color: active ? colors.primary : colors.textMuted, fontWeight: active ? '800' : '600' },
              ]}
            >
              {label}
            </Text>
            <View style={[styles.indicator, { backgroundColor: active ? colors.primary : 'transparent' }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { fontSize: 12 },
  indicator: { width: 22, height: 3, borderRadius: 999 },
});
