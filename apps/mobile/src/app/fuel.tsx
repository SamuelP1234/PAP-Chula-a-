import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import type {
  Favorite,
  FavoritesList,
  FuelStationListResponse,
  FuelStationSummary,
  FuelType,
  PriceAlert,
  PriceFreshness,
} from '@chula/shared-types';
import { FUEL_TYPES } from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, Card, MutedText, SectionTitle, TextField } from '../components/ui';
import { formatDate, parsePricePerLitre } from '../lib/garage';
import { externalMapsUrl, getDevicePosition } from '../lib/geolocation';
import { useAuth } from '../providers/auth';
import { useI18n, type TranslationKey } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

const FUEL_LABELS: Record<FuelType, TranslationKey> = {
  gasoline_95: 'fuelGasoline95',
  gasoline_98: 'fuelGasoline98',
  diesel: 'fuelDiesel',
  lpg: 'fuelLpg',
  electric: 'fuelElectric',
  other: 'fuelOther',
};

const FRESH_LABELS: Record<PriceFreshness, TranslationKey> = {
  current: 'freshCurrent',
  stale: 'freshStale',
  demo: 'freshDemo',
  unknown: 'freshUnknown',
};

interface AppliedSearch {
  q: string;
  fuel: FuelType;
  lat: string;
  lng: string;
  radiusKm: string;
}

function buildPath(search: AppliedSearch): string {
  const params = new URLSearchParams({ fuel: search.fuel, sort: 'price', limit: '20' });
  if (search.q.trim().length >= 2) params.set('q', search.q.trim());
  const lat = Number(search.lat.trim().replace(',', '.'));
  const lng = Number(search.lng.trim().replace(',', '.'));
  if (search.lat.trim() && search.lng.trim() && Number.isFinite(lat) && Number.isFinite(lng)) {
    params.set('lat', String(lat));
    params.set('lng', String(lng));
    params.set('radiusKm', search.radiusKm.trim() || '25');
    params.set('sort', 'distance');
  }
  return `/fuel-stations?${params.toString()}`;
}

function StationCard({
  station,
  isFavorite,
  onToggleFavorite,
  onCreateAlert,
}: {
  station: FuelStationSummary;
  isFavorite: boolean;
  onToggleFavorite: (station: FuelStationSummary) => void;
  onCreateAlert: (station: FuelStationSummary) => void;
}): React.JSX.Element {
  const { t, locale } = useI18n();
  const { colors } = useAppTheme();
  const shown = station.prices.slice(0, 3);
  return (
    <Card>
      <Text style={[styles.stationName, { color: colors.text }]}>{station.name}</Text>
      <MutedText>
        {[station.brand, station.municipality, station.district].filter(Boolean).join(' · ')}
        {station.distanceKm !== null ? ` · ${station.distanceKm} km` : ''}
      </MutedText>
      {station.address ? <MutedText>{station.address}</MutedText> : null}
      <View style={styles.prices}>
        {shown.map((price) => (
          <View key={price.fuelType} style={[styles.priceRow, { borderColor: colors.border }]}>
            <Text style={[styles.priceMain, { color: colors.text }]}>
              {t(FUEL_LABELS[price.fuelType])}: {price.pricePerLitre.toFixed(3)} {t('pricePerLitreShort')}
            </Text>
            <MutedText>
              {price.source} · {t(FRESH_LABELS[price.freshness])}
              {price.sourceUpdatedAt ? ` · ${formatDate(price.sourceUpdatedAt, locale)}` : ''}
            </MutedText>
          </View>
        ))}
      </View>
      <View style={styles.selectorRow}>
        <Button title={t('favoriteBtn')} variant={isFavorite ? 'primary' : 'secondary'} onPress={() => onToggleFavorite(station)} />
        <Button title={t('createPriceAlert')} variant="ghost" onPress={() => onCreateAlert(station)} />
        <Button
          title={t('directionsBtn')}
          variant="ghost"
          onPress={() => void Linking.openURL(externalMapsUrl(station.latitude, station.longitude))}
        />
      </View>
    </Card>
  );
}

export default function FuelScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const [q, setQ] = useState('');
  const [fuel, setFuel] = useState<FuelType>('diesel');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [radiusKm, setRadiusKm] = useState('25');
  const [applied, setApplied] = useState<AppliedSearch>({
    q: '',
    fuel: 'diesel',
    lat: '',
    lng: '',
    radiusKm: '25',
  });

  const path = useMemo(() => buildPath(applied), [applied]);
  const stationsQuery = useQuery({
    queryKey: ['fuel-stations', path],
    queryFn: () => authedFetch<FuelStationListResponse>(path),
    enabled: status === 'authenticated',
  });

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  const queryClient = useQueryClient();
  const [threshold, setThreshold] = useState('');
  const favoritesQuery = useQuery({
    queryKey: ['favorites'],
    queryFn: () => authedFetch<FavoritesList>('/favorites'),
    enabled: status === 'authenticated',
  });
  const alertsQuery = useQuery({
    queryKey: ['price-alerts'],
    queryFn: () => authedFetch<PriceAlert[]>('/price-alerts'),
    enabled: status === 'authenticated',
  });
  const invalidateFuelExtras = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: ['favorites'] });
    await queryClient.invalidateQueries({ queryKey: ['price-alerts'] });
  };
  const favoriteStationIds = new Set((favoritesQuery.data?.stations ?? []).map((station) => station.id));
  const toggleFavorite = useMutation({
    mutationFn: async (station: FuelStationSummary) => {
      if (favoriteStationIds.has(station.id)) {
        await authedFetch<void>(`/favorites/station/${station.id}`, { method: 'DELETE' });
      } else {
        await authedFetch<Favorite>('/favorites', {
          method: 'POST',
          body: { targetKind: 'station', targetId: station.id },
        });
      }
    },
    onSuccess: invalidateFuelExtras,
  });
  const createAlert = useMutation({
    mutationFn: async (station: FuelStationSummary) => {
      const thresholdPerLitre = parsePricePerLitre(threshold);
      if (thresholdPerLitre === null) throw new Error(t('requiredFields'));
      return authedFetch<PriceAlert>('/price-alerts', {
        method: 'POST',
        body: { stationId: station.id, fuelType: applied.fuel, thresholdPerLitre },
      });
    },
    onSuccess: invalidateFuelExtras,
  });

  if (status === 'loading') {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  const apply = (): void => setApplied({ q, fuel, lat, lng, radiusKm });
  const data = stationsQuery.data;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('fuelStations')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('fuelStations')}</Text>
        <MutedText>{t('fuelSubtitle')}</MutedText>
        <Button title={t('back')} variant="ghost" onPress={() => router.back()} />
      </View>

      <Card>
        <SectionTitle>{t('searchStations')}</SectionTitle>
        <TextField
          label={t('stationSearchPlaceholder')}
          value={q}
          onChangeText={setQ}
          placeholder="Porto"
          testID="fuel-q"
        />
        <MutedText>{t('fuel')}</MutedText>
        <View style={styles.selectorRow}>
          {FUEL_TYPES.map((option) => (
            <Button
              key={option}
              title={t(FUEL_LABELS[option])}
              variant={option === fuel ? 'primary' : 'secondary'}
              onPress={() => setFuel(option)}
            />
          ))}
        </View>
        <MutedText>{t('nearCoordsOptional')}</MutedText>
        <TextField label={t('latitudeField')} value={lat} onChangeText={setLat} keyboardType="decimal-pad" />
        <TextField label={t('longitudeField')} value={lng} onChangeText={setLng} keyboardType="decimal-pad" />
        <TextField label={t('radiusKmField')} value={radiusKm} onChangeText={setRadiusKm} keyboardType="decimal-pad" />
        <Button
          title={t('useMyLocation')}
          variant="ghost"
          onPress={() => {
            void getDevicePosition().then((position) => {
              if (position) {
                setLat(String(position.latitude));
                setLng(String(position.longitude));
              }
            });
          }}
        />
        <Button title={t('searchStations')} onPress={apply} loading={stationsQuery.isFetching} />
        <Button
          title={t('viewOnMap')}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/map',
              params: {
                q: applied.q,
                fuel: applied.fuel,
                lat: applied.lat,
                lng: applied.lng,
                radiusKm: applied.radiusKm,
              },
            })
          }
        />
      </Card>

      {stationsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {stationsQuery.isError ? <Banner kind="error">{t('garageLoadError')}</Banner> : null}
      {data && data.data.length === 0 ? <MutedText>{t('noStations')}</MutedText> : null}
      {(data?.data ?? []).map((station) => (
        <StationCard
          key={station.id}
          station={station}
          isFavorite={favoriteStationIds.has(station.id)}
          onToggleFavorite={(target) => toggleFavorite.mutate(target)}
          onCreateAlert={(target) => createAlert.mutate(target)}
        />
      ))}
      <TextField label={t('thresholdField')} value={threshold} onChangeText={setThreshold} keyboardType="decimal-pad" testID="alert-threshold" />
      {(favoritesQuery.data?.stations ?? []).length > 0 ? (
        <Card>
          <SectionTitle>{t('favoritesTitle')}</SectionTitle>
          {(favoritesQuery.data?.stations ?? []).map((station) => (
            <MutedText key={station.id}>{station.name}</MutedText>
          ))}
        </Card>
      ) : null}
      {(alertsQuery.data ?? []).length > 0 ? (
        <Card>
          <SectionTitle>{t('priceAlertTitle')}</SectionTitle>
          {(alertsQuery.data ?? []).map((alert) => (
            <MutedText key={alert.id}>
              {alert.stationName}: {t(FUEL_LABELS[alert.fuelType])} ≤ {alert.thresholdPerLitre} {t('pricePerLitreShort')}
            </MutedText>
          ))}
        </Card>
      ) : null}
      {data ? <MutedText>{data.attribution}</MutedText> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  stationName: { fontSize: 17, fontWeight: '800' },
  prices: { marginTop: spacing.sm, gap: spacing.xs },
  priceRow: { borderTopWidth: 1, paddingVertical: spacing.sm, gap: 2 },
  priceMain: { fontSize: 15, fontWeight: '700' },
});
