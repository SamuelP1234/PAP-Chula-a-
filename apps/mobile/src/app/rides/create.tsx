import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { Ride, Vehicle } from '@chula/shared-types';
import { rideCreateSchema } from '@chula/shared-validation';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../../components/Screen';
import { Banner, Button, Card, MutedText, SectionTitle, TextField } from '../../components/ui';
import { ApiClientError } from '../../lib/api';
import { parseKm, parseMoneyToCents } from '../../lib/garage';
import { useAuth } from '../../providers/auth';
import { useI18n } from '../../providers/i18n';
import { useAppTheme } from '../../providers/theme';

function defaultDeparture(): string {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  return date.toISOString().slice(0, 16);
}

function parseDecimal(input: string): number | undefined {
  const normalized = input.trim().replace(',', '.');
  if (!normalized) return undefined;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : Number.NaN;
}

export default function CreateRideScreen(): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const queryClient = useQueryClient();

  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [departsAt, setDepartsAt] = useState(defaultDeparture());
  const [seats, setSeats] = useState('2');
  const [price, setPrice] = useState('');
  const [consumption, setConsumption] = useState('');
  const [origin, setOrigin] = useState('');
  const [originExact, setOriginExact] = useState('');
  const [intermediate, setIntermediate] = useState('');
  const [destination, setDestination] = useState('');
  const [destinationExact, setDestinationExact] = useState('');
  const [distance1, setDistance1] = useState('');
  const [distance2, setDistance2] = useState('');
  const [toll2, setToll2] = useState('');
  const [error, setError] = useState<string | null>(null);

  const vehiclesQuery = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => authedFetch<Vehicle[]>('/vehicles'),
    enabled: status === 'authenticated',
  });
  const vehicles = vehiclesQuery.data ?? [];
  const selectedVehicleId = useMemo(
    () => vehicleId ?? vehicles.find((vehicle) => vehicle.isMain)?.id ?? vehicles[0]?.id ?? null,
    [vehicleId, vehicles],
  );

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  const createRide = useMutation({
    mutationFn: async () => {
      if (!selectedVehicleId) throw new Error(t('requiredFields'));
      const seatsTotal = parseKm(seats);
      const fuelPricePerLitre = parseDecimal(price);
      const consumptionL100Used = parseDecimal(consumption);
      const d1 = parseDecimal(distance1);
      const d2 = parseDecimal(distance2);
      const tollCents = toll2.trim() ? parseMoneyToCents(toll2) : 0;
      if (
        seatsTotal === null ||
        fuelPricePerLitre === undefined ||
        Number.isNaN(fuelPricePerLitre) ||
        d1 === undefined ||
        Number.isNaN(d1) ||
        tollCents === null
      ) {
        throw new Error(t('requiredFields'));
      }
      const hasIntermediate = intermediate.trim().length >= 2;
      if (hasIntermediate && (d2 === undefined || Number.isNaN(d2))) {
        throw new Error(t('requiredFields'));
      }
      const candidate = {
        vehicleId: selectedVehicleId,
        departsAt: new Date(departsAt),
        seatsTotal,
        driverIncluded: true,
        fuelPricePerLitre,
        ...(consumptionL100Used !== undefined && !Number.isNaN(consumptionL100Used)
          ? { consumptionL100Used }
          : {}),
        costMethod: 'proportional' as const,
        globalTollsCents: 0,
        stops: hasIntermediate
          ? [
              { label: origin.trim(), ...(originExact.trim() ? { exactAddress: originExact.trim() } : {}) },
              {
                label: intermediate.trim(),
                distanceFromPrevKm: d1,
                distanceSource: 'declared' as const,
                tollCentsFromPrev: 0,
              },
              {
                label: destination.trim(),
                ...(destinationExact.trim() ? { exactAddress: destinationExact.trim() } : {}),
                distanceFromPrevKm: d2 as number,
                distanceSource: 'declared' as const,
                tollCentsFromPrev: tollCents,
              },
            ]
          : [
              { label: origin.trim(), ...(originExact.trim() ? { exactAddress: originExact.trim() } : {}) },
              {
                label: destination.trim(),
                ...(destinationExact.trim() ? { exactAddress: destinationExact.trim() } : {}),
                distanceFromPrevKm: d1,
                distanceSource: 'declared' as const,
                tollCentsFromPrev: tollCents,
              },
            ],
      };
      if (!rideCreateSchema.safeParse(candidate).success) throw new Error(t('requiredFields'));
      return authedFetch<Ride>('/rides', { method: 'POST', body: candidate });
    },
    onSuccess: async (ride) => {
      await queryClient.invalidateQueries({ queryKey: ['rides'] });
      router.replace(`/rides/${ride.id}`);
    },
    onError: (caught) => {
      setError(
        caught instanceof Error && caught.message === t('requiredFields')
          ? caught.message
          : caught instanceof ApiClientError
            ? caught.message
            : t('unexpectedError'),
      );
    },
  });

  if (status === 'loading') {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('createRide')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('createRide')}</Text>
        <Button title={t('back')} variant="ghost" onPress={() => router.back()} />
      </View>

      {error ? <Banner kind="error">{error}</Banner> : null}

      <Card>
        <SectionTitle>{t('vehicles')}</SectionTitle>
        {vehiclesQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {!vehiclesQuery.isLoading && vehicles.length === 0 ? <MutedText>{t('noVehicles')}</MutedText> : null}
        {vehicles.map((vehicle) => (
          <Button
            key={vehicle.id}
            title={`${vehicle.brand} ${vehicle.model} · ${vehicle.plateMasked}`}
            variant={vehicle.id === selectedVehicleId ? 'primary' : 'secondary'}
            onPress={() => setVehicleId(vehicle.id)}
          />
        ))}
      </Card>

      <Card>
        <TextField label={t('departsField')} value={departsAt} onChangeText={setDepartsAt} testID="ride-departs" />
        <TextField label={t('seatsField')} value={seats} onChangeText={setSeats} keyboardType="number-pad" />
        <TextField label={t('priceAssumptionField')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" testID="ride-price" />
        <TextField label={t('consumptionAssumptionField')} value={consumption} onChangeText={setConsumption} keyboardType="decimal-pad" />
        <TextField label={t('originField')} value={origin} onChangeText={setOrigin} testID="ride-origin" />
        <TextField label={t('exactAddressField')} value={originExact} onChangeText={setOriginExact} />
        <TextField label={t('intermediateField')} value={intermediate} onChangeText={setIntermediate} />
        <TextField label={t('destinationField')} value={destination} onChangeText={setDestination} testID="ride-destination" />
        <TextField label={t('exactAddressField')} value={destinationExact} onChangeText={setDestinationExact} />
        <TextField label={`${t('distanceField')} 1`} value={distance1} onChangeText={setDistance1} keyboardType="decimal-pad" testID="ride-dist1" />
        {intermediate.trim().length >= 2 ? (
          <TextField label={`${t('distanceField')} 2`} value={distance2} onChangeText={setDistance2} keyboardType="decimal-pad" testID="ride-dist2" />
        ) : null}
        <TextField label={t('tollEurField')} value={toll2} onChangeText={setToll2} keyboardType="decimal-pad" />
        <Button title={t('createRide')} onPress={() => { setError(null); createRide.mutate(); }} loading={createRide.isPending} />
      </Card>

      <MutedText>{t('fuelSubtitle')}</MutedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
});
