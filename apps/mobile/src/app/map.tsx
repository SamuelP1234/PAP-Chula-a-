import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type {
  FuelStationListResponse,
  FuelStationSummary,
  FuelType,
  PriceFreshness,
} from '@chula/shared-types';
import { FUEL_TYPES } from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { StationMap } from '../components/StationMap';
import { Banner, Button, Card, MutedText, SectionTitle, TextField } from '../components/ui';
import { externalMapsUrl, getDevicePosition } from '../lib/geolocation';
import { buildFuelStationsPath, parseFuelTypeParam, priceForFuel, type FuelSearchInput } from '../lib/fuel';
import { formatDate } from '../lib/garage';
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

const FALLBACK_CENTER = { latitude: 41.1579, longitude: -8.6291 }; // Porto (demo)

function paramString(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

export default function StationMapScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const params = useLocalSearchParams<{ q?: string; fuel?: string; lat?: string; lng?: string; radiusKm?: string }>();

  const [q, setQ] = useState(paramString(params.q));
  const [fuel, setFuel] = useState<FuelType>(parseFuelTypeParam(params.fuel) ?? 'diesel');
  const [lat, setLat] = useState(paramString(params.lat));
  const [lng, setLng] = useState(paramString(params.lng));
  const [radiusKm, setRadiusKm] = useState(paramString(params.radiusKm) || '25');
  const [applied, setApplied] = useState<FuelSearchInput>({
    q: paramString(params.q),
    fuel: parseFuelTypeParam(params.fuel) ?? 'diesel',
    lat: paramString(params.lat),
    lng: paramString(params.lng),
    radiusKm: paramString(params.radiusKm) || '25',
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ latitude: number; longitude: number } | null>(null);

  const path = useMemo(() => buildFuelStationsPath(applied, 50), [applied]);
  const stationsQuery = useQuery({
    queryKey: ['fuel-stations', path],
    queryFn: () => authedFetch<FuelStationListResponse>(path),
    enabled: status === 'authenticated',
  });
  const stations = stationsQuery.data?.data ?? [];
  const selected = stations.find((station) => station.id === selectedId) ?? null;

  const appliedLat = Number(applied.lat.trim().replace(',', '.'));
  const appliedLng = Number(applied.lng.trim().replace(',', '.'));
  const center =
    selected !== null
      ? { latitude: selected.latitude, longitude: selected.longitude }
      : Number.isFinite(appliedLat) && Number.isFinite(appliedLng) && applied.lat.trim() && applied.lng.trim()
        ? { latitude: appliedLat, longitude: appliedLng }
        : FALLBACK_CENTER;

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

  const applySearch = (): void => {
    setApplied({ q, fuel, lat, lng, radiusKm });
    setSelectedId(null);
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('mapTitle')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('mapTitle')}</Text>
        <MutedText>{t('mapSubtitle')}</MutedText>
        <Button title={t('back')} variant="ghost" onPress={() => router.replace('/home')} />
      </View>

      <Card>
        <SectionTitle>{t('searchStations')}</SectionTitle>
        <TextField label={t('stationSearchPlaceholder')} value={q} onChangeText={setQ} placeholder="Porto" testID="map-q" />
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
        <TextField label={t('latitudeField')} value={lat} onChangeText={setLat} keyboardType="decimal-pad" />
        <TextField label={t('longitudeField')} value={lng} onChangeText={setLng} keyboardType="decimal-pad" />
        <TextField label={t('radiusKmField')} value={radiusKm} onChangeText={setRadiusKm} keyboardType="decimal-pad" />
        <Button
          title={t('useMyLocation')}
          variant="ghost"
          onPress={() => {
            void getDevicePosition().then((position) => {
              if (position) {
                setUserLocation(position);
                const nextLat = String(position.latitude);
                const nextLng = String(position.longitude);
                setLat(nextLat);
                setLng(nextLng);
                setApplied({ q, fuel, lat: nextLat, lng: nextLng, radiusKm });
              }
            });
          }}
        />
        <Button title={t('searchStations')} onPress={applySearch} loading={stationsQuery.isFetching} />
      </Card>

      <StationMap
        center={center}
        stations={stations}
        fuel={applied.fuel}
        selectedId={selectedId}
        onSelect={setSelectedId}
        userLocation={userLocation}
        onCenterChange={setMapCenter}
      />
      {mapCenter ? (
        <Button
          title={t('searchThisArea')}
          variant="secondary"
          onPress={() => {
            const nextLat = mapCenter.latitude.toFixed(4);
            const nextLng = mapCenter.longitude.toFixed(4);
            setLat(nextLat);
            setLng(nextLng);
            setApplied((current) => ({ ...current, lat: nextLat, lng: nextLng }));
            setSelectedId(null);
          }}
        />
      ) : null}
      {stationsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {stationsQuery.isError ? <Banner kind="error">{t('garageLoadError')}</Banner> : null}
      {stations.length === 0 && !stationsQuery.isLoading ? <MutedText>{t('noStations')}</MutedText> : null}

      {stations.map((station) => (
        <StationRow
          key={station.id}
          station={station}
          fuel={applied.fuel}
          selected={station.id === selectedId}
          onPress={() => setSelectedId(station.id)}
        />
      ))}

      {selected ? <SelectedActions station={selected} fuel={applied.fuel} /> : null}
      {stationsQuery.data ? <MutedText>{stationsQuery.data.attribution}</MutedText> : null}
    </Screen>
  );
}

function StationRow({
  station,
  fuel,
  selected,
  onPress,
}: {
  station: FuelStationSummary;
  fuel: FuelType;
  selected: boolean;
  onPress: () => void;
}): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const price = priceForFuel(station, fuel);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}>
      <View
        style={[
          styles.rowCard,
          { backgroundColor: colors.surface, borderColor: selected ? colors.primary : colors.border },
        ]}
      >
        <Text style={[styles.stationName, { color: colors.text }]}>{station.name}</Text>
        <MutedText>
          {[station.brand, station.municipality, station.district].filter(Boolean).join(' · ')}
          {station.distanceKm !== null ? ` · ${station.distanceKm} km` : ''}
        </MutedText>
        {price ? (
          <MutedText>
            {t(FUEL_LABELS[price.fuelType])}: {price.pricePerLitre.toFixed(3)} {t('pricePerLitreShort')} ·{' '}
            {t(FRESH_LABELS[price.freshness])}
            {price.sourceUpdatedAt ? ` · ${formatDate(price.sourceUpdatedAt, locale)}` : ''}
          </MutedText>
        ) : (
          <MutedText>{t('freshUnknown')}</MutedText>
        )}
      </View>
    </Pressable>
  );
}

function SelectedActions({ station, fuel }: { station: FuelStationSummary; fuel: FuelType }): React.JSX.Element {
  const { t } = useI18n();
  const price = priceForFuel(station, fuel);
  return (
    <Card>
      <SectionTitle>{station.name}</SectionTitle>
      {station.address ? <MutedText>{station.address}</MutedText> : null}
      <Button
        title={t('directionsBtn')}
        variant="secondary"
        onPress={() => void Linking.openURL(externalMapsUrl(station.latitude, station.longitude))}
      />
      <Button
        title={t('refuelHere')}
        onPress={() =>
          router.push({
            pathname: '/garage',
            params: {
              stationText: station.name,
              fuelStationId: station.id,
              fuelType: fuel,
              ...(price ? { pricePerLitre: price.pricePerLitre.toFixed(3) } : {}),
            },
          })
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  rowCard: {
    borderWidth: 2,
    borderRadius: 20,
    padding: spacing.lg,
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  stationName: { fontSize: 17, fontWeight: '800' },
});
