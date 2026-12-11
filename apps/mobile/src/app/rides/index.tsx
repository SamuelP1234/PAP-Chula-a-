import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Ride } from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../../components/Screen';
import { Banner, Button, Card, MutedText, SectionTitle, TextField } from '../../components/ui';
import { formatDate, formatEur } from '../../lib/garage';
import { useAuth } from '../../providers/auth';
import { useI18n } from '../../providers/i18n';
import { useAppTheme } from '../../providers/theme';

export default function RidesScreen(): React.JSX.Element {
  const { t, locale } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [applied, setApplied] = useState<{ origin: string; destination: string }>({ origin: '', destination: '' });

  const params = new URLSearchParams();
  if (applied.origin.trim()) params.set('origin', applied.origin.trim());
  if (applied.destination.trim()) params.set('destination', applied.destination.trim());
  const path = `/rides?${params.toString()}`;

  const ridesQuery = useQuery({
    queryKey: ['rides', path],
    queryFn: () => authedFetch<Ride[]>(path),
    enabled: status === 'authenticated',
  });

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  if (status === 'loading') {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  const rides = ridesQuery.data ?? [];

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('rides')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('rides')}</Text>
        <Button title={t('back')} variant="ghost" onPress={() => router.replace('/home')} />
      </View>

      <Card>
        <SectionTitle>{t('searchRides')}</SectionTitle>
        <TextField label={t('originField')} value={origin} onChangeText={setOrigin} testID="ride-origin" />
        <TextField label={t('destinationField')} value={destination} onChangeText={setDestination} testID="ride-destination" />
        <Button title={t('searchRides')} onPress={() => setApplied({ origin, destination })} loading={ridesQuery.isFetching} />
        <Button title={t('createRide')} variant="secondary" onPress={() => router.push('/rides/create')} />
      </Card>

      {ridesQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {ridesQuery.isError ? <Banner kind="error">{t('garageLoadError')}</Banner> : null}
      {!ridesQuery.isLoading && rides.length === 0 ? <MutedText>{t('noRides')}</MutedText> : null}

      {rides.map((ride) => (
        <Pressable
          key={ride.id}
          accessibilityRole="button"
          onPress={() => router.push(`/rides/${ride.id}`)}
        >
          <Card>
            <Text style={[styles.rideTitle, { color: colors.text }]}>
              {ride.stops[0]?.label} → {ride.stops.at(-1)?.label}
            </Text>
            <MutedText>
              {formatDate(ride.departsAt, locale)} · {ride.driverDisplayName} ·{' '}
              {Math.min(...ride.freeSeatsPerSegment, ride.seatsTotal)} {t('driverFreeSeats')}
            </MutedText>
            <MutedText>
              {ride.vehicle.brand} {ride.vehicle.model} · {ride.latestEstimate ? formatEur(ride.latestEstimate.totalCents, locale) : '—'}
            </MutedText>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  rideTitle: { fontSize: 17, fontWeight: '800' },
});
