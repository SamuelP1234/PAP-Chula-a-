import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type {
  Booking,
  BookingBalance,
  Payment,
  PaymentMethod,
  Ride,
} from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../../components/Screen';
import { Banner, Button, Card, MutedText, SectionTitle, TextField } from '../../components/ui';
import { ApiClientError } from '../../lib/api';
import { formatDate, formatEur, parseMoneyToCents, todayIsoDate } from '../../lib/garage';
import { useAuth } from '../../providers/auth';
import { useI18n, type TranslationKey } from '../../providers/i18n';
import { useAppTheme } from '../../providers/theme';

const METHOD_KEYS: Record<PaymentMethod, TranslationKey> = {
  money: 'methodMoney',
  mb_way: 'methodMbway',
  transfer: 'methodTransfer',
  demo_card: 'methodDemo',
  other: 'methodOther',
};

function idemKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000_000)}`;
}

export default function RideDetailScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rideId = typeof id === 'string' ? id : '';
  const { t, locale } = useI18n();
  const { colors } = useAppTheme();
  const { status, user, authedFetch } = useAuth();
  const queryClient = useQueryClient();

  const [boardStopId, setBoardStopId] = useState<string | null>(null);
  const [alightStopId, setAlightStopId] = useState<string | null>(null);
  const [seats, setSeats] = useState('1');
  const [reason, setReason] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('mb_way');
  const [myBookingId, setMyBookingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const rideQuery = useQuery({
    queryKey: ['ride', rideId],
    queryFn: () => authedFetch<Ride>(`/rides/${rideId}`),
    enabled: status === 'authenticated' && rideId.length > 0,
  });
  const ride = rideQuery.data;
  const isDriver = ride !== undefined && user !== null && ride.driverId === user.id;

  const bookingsQuery = useQuery({
    queryKey: ['ride-bookings', rideId],
    queryFn: async (): Promise<Booking[] | null> => {
      try {
        return await authedFetch<Booking[]>(`/rides/${rideId}/bookings`);
      } catch {
        return null;
      }
    },
    enabled: status === 'authenticated' && rideId.length > 0,
  });
  const bookings = bookingsQuery.data ?? [];
  const myBookingFromList = user ? bookings.find((booking) => booking.passengerId === user.id) : undefined;
  const effectiveBookingId = myBookingId ?? myBookingFromList?.id ?? null;

  const myBookingQuery = useQuery({
    queryKey: ['booking', effectiveBookingId],
    queryFn: () => authedFetch<Booking>(`/bookings/${effectiveBookingId}`),
    enabled: status === 'authenticated' && effectiveBookingId !== null,
  });
  const myBooking = myBookingQuery.data;
  const balanceBookingId = isDriver ? null : myBooking?.status === 'ACCEPTED' ? myBooking.id : null;

  const balanceQuery = useQuery({
    queryKey: ['balance', balanceBookingId],
    queryFn: () => authedFetch<BookingBalance>(`/bookings/${balanceBookingId}/balance`),
    enabled: balanceBookingId !== null,
  });

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  const fail = (caught: unknown): void => {
    setFeedback({
      kind: 'error',
      text: caught instanceof ApiClientError ? caught.message : t('unexpectedError'),
    });
  };
  const done = async (text: string): Promise<void> => {
    setFeedback({ kind: 'success', text });
    await queryClient.invalidateQueries({ queryKey: ['ride', rideId] });
    await queryClient.invalidateQueries({ queryKey: ['ride-bookings', rideId] });
    await queryClient.invalidateQueries({ queryKey: ['booking', effectiveBookingId] });
    await queryClient.invalidateQueries({ queryKey: ['balance', balanceBookingId] });
    await queryClient.invalidateQueries({ queryKey: ['rides'] });
  };

  const requestSeat = useMutation({
    mutationFn: async () => {
      const board = boardStopId ?? ride?.stops[0]?.id;
      const alight = alightStopId ?? ride?.stops.at(-1)?.id;
      if (!board || !alight) throw new Error(t('requiredFields'));
      return authedFetch<Booking>(`/rides/${rideId}/bookings/requests`, {
        method: 'POST',
        body: { boardStopId: board, alightStopId: alight, seats: Math.max(1, Number(seats) || 1) },
      });
    },
    onSuccess: async (booking) => {
      setMyBookingId(booking.id);
      await done(t('bookRequestSent'));
    },
    onError: fail,
  });

  const acceptBooking = useMutation({
    mutationFn: (bookingId: string) =>
      authedFetch(`/bookings/${bookingId}/accept`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idemKey(`accept-${bookingId}`) },
      }),
    onSuccess: async () => done(t('savedGeneric')),
    onError: fail,
  });

  const rejectBooking = useMutation({
    mutationFn: (bookingId: string) =>
      authedFetch<Booking>(`/bookings/${bookingId}/reject`, { method: 'POST', body: {} }),
    onSuccess: async () => done(t('savedGeneric')),
    onError: fail,
  });

  const cancelRide = useMutation({
    mutationFn: () =>
      authedFetch<Ride>(`/rides/${rideId}/cancel`, {
        method: 'POST',
        body: { reason: reason.trim() || t('cancelRideBtn') },
      }),
    onSuccess: async () => done(t('savedGeneric')),
    onError: fail,
  });

  const cancelBooking = useMutation({
    mutationFn: () =>
      authedFetch<Booking>(`/bookings/${effectiveBookingId}/cancel`, {
        method: 'POST',
        body: { reason: reason.trim() || t('cancelBookingBtn') },
      }),
    onSuccess: async () => done(t('savedGeneric')),
    onError: fail,
  });

  const declarePayment = useMutation({
    mutationFn: async () => {
      const amountCents = parseMoneyToCents(payAmount);
      if (!myBooking || amountCents === null) throw new Error(t('requiredFields'));
      return authedFetch<Payment>('/payments', {
        method: 'POST',
        headers: { 'Idempotency-Key': idemKey(`pay-${myBooking.id}`) },
        body: {
          bookingId: myBooking.id,
          method: payMethod,
          amountCents,
          declaredAt: new Date(`${todayIsoDate()}T12:00:00.000Z`).toISOString(),
        },
      });
    },
    onSuccess: async () => {
      setPayAmount('');
      await done(t('savedGeneric'));
    },
    onError: fail,
  });

  const favoriteRide = useMutation({
    mutationFn: () =>
      authedFetch(`/favorites`, {
        method: 'POST',
        body: { targetKind: 'ride', targetId: rideId },
      }),
    onSuccess: async () => done(t('savedGeneric')),
    onError: fail,
  });

  const confirmPayment = useMutation({
    mutationFn: (paymentId: string) =>
      authedFetch<Payment>(`/payments/${paymentId}/confirm`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idemKey(`confirm-${paymentId}`) },
      }),
    onSuccess: async () => done(t('savedGeneric')),
    onError: fail,
  });

  if (status === 'loading' || rideQuery.isLoading) {
    return (
      <Screen scroll={false} contentStyle={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  if (!ride) {
    return (
      <Screen>
        <Banner kind="error">{t('garageLoadError')}</Banner>
        <Button title={t('back')} onPress={() => router.back()} />
      </Screen>
    );
  }

  const stops = ride.stops;
  const selectedBoard = boardStopId ?? stops[0]?.id ?? null;
  const selectedAlight = alightStopId ?? stops.at(-1)?.id ?? null;
  const balance = balanceQuery.data;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('rideDetail')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>
          {stops[0]?.label} → {stops.at(-1)?.label}
        </Text>
        <MutedText>
          {formatDate(ride.departsAt, locale)} · {ride.driverDisplayName} · {ride.status}
        </MutedText>
        <MutedText>
          {ride.vehicle.brand} {ride.vehicle.model} · {Math.min(...ride.freeSeatsPerSegment, ride.seatsTotal)}{' '}
          {t('driverFreeSeats')}
        </MutedText>
        {ride.notesPublic ? <MutedText>{ride.notesPublic}</MutedText> : null}
        <Button title={t('back')} variant="ghost" onPress={() => router.back()} />
        <Button title={t('favoriteBtn')} variant="secondary" onPress={() => favoriteRide.mutate()} loading={favoriteRide.isPending} />
      </View>

      {feedback ? <Banner kind={feedback.kind}>{feedback.text}</Banner> : null}

      <Card>
        <SectionTitle>{t('rides')}</SectionTitle>
        {stops.map((stop) => (
          <MutedText key={stop.id}>
            {stop.seq + 1}. {stop.label}
            {stop.exactAddress ? ` — ${stop.exactAddress}` : ''}
            {stop.distanceFromPrevKm !== null ? ` · ${stop.distanceFromPrevKm} km` : ''}
          </MutedText>
        ))}
        {ride.latestEstimate ? (
          <MutedText>
            {t('totalSpent')}: {formatEur(ride.latestEstimate.totalCents, locale)} · v{ride.latestEstimate.version}
            {ride.myShareCents !== null ? ` · ${t('myShare')}: ${formatEur(ride.myShareCents, locale)}` : ''}
          </MutedText>
        ) : null}
      </Card>

      {!isDriver && !myBooking ? (
        <Card>
          <SectionTitle>{t('requestSeat')}</SectionTitle>
          <MutedText>{t('boardField')}</MutedText>
          <View style={styles.selectorRow}>
            {stops.map((stop) => (
              <Button
                key={stop.id}
                title={stop.label}
                variant={stop.id === selectedBoard ? 'primary' : 'secondary'}
                onPress={() => setBoardStopId(stop.id)}
              />
            ))}
          </View>
          <MutedText>{t('alightField')}</MutedText>
          <View style={styles.selectorRow}>
            {stops.map((stop) => (
              <Button
                key={stop.id}
                title={stop.label}
                variant={stop.id === selectedAlight ? 'primary' : 'secondary'}
                onPress={() => setAlightStopId(stop.id)}
              />
            ))}
          </View>
          <TextField label={t('seatsField')} value={seats} onChangeText={setSeats} keyboardType="number-pad" />
          <Button title={t('requestSeat')} onPress={() => requestSeat.mutate()} loading={requestSeat.isPending} />
        </Card>
      ) : null}

      {myBooking ? (
        <Card>
          <SectionTitle>{t('balance')}</SectionTitle>
          <MutedText>
            {myBooking.status} · {myBooking.boardLabel} → {myBooking.alightLabel}
          </MutedText>
          {balance ? (
            <>
              <MutedText>
                {t('expected')}: {balance.expectedCents === null ? '—' : formatEur(balance.expectedCents, locale)} ·{' '}
                {t('received')}: {formatEur(balance.receivedCents, locale)} · {t('outstanding')}:{' '}
                {balance.outstandingCents === null ? '—' : formatEur(balance.outstandingCents, locale)} ·{' '}
                {balance.state === 'PAID' ? t('paidState') : balance.state === 'PARTIAL' ? t('partialState') : t('pendingState')}
              </MutedText>
              {balance.payments.map((payment) => (
                <MutedText key={payment.id}>
                  {t(METHOD_KEYS[payment.method])} · {formatEur(payment.amountCents, locale)} · {payment.status}
                </MutedText>
              ))}
            </>
          ) : null}
          {myBooking.status === 'ACCEPTED' ? (
            <>
              <TextField label={t('amount')} value={payAmount} onChangeText={setPayAmount} keyboardType="decimal-pad" testID="pay-amount" />
              <View style={styles.selectorRow}>
                {(Object.keys(METHOD_KEYS) as PaymentMethod[]).map((method) => (
                  <Button
                    key={method}
                    title={t(METHOD_KEYS[method])}
                    variant={method === payMethod ? 'primary' : 'secondary'}
                    onPress={() => setPayMethod(method)}
                  />
                ))}
              </View>
              <Button title={t('declarePayment')} onPress={() => declarePayment.mutate()} loading={declarePayment.isPending} />
            </>
          ) : null}
          <TextField label={t('reasonField')} value={reason} onChangeText={setReason} />
          <Button title={t('cancelBookingBtn')} variant="danger" onPress={() => cancelBooking.mutate()} loading={cancelBooking.isPending} />
        </Card>
      ) : null}

      {isDriver ? (
        <Card>
          <SectionTitle>{t('balance')}</SectionTitle>
          {bookings.length === 0 ? <MutedText>{t('noRides')}</MutedText> : null}
          {bookings.map((booking) => (
            <View key={booking.id} style={styles.bookingRow}>
              <MutedText>
                {booking.passengerDisplayName} · {booking.boardLabel} → {booking.alightLabel} · {booking.status}
              </MutedText>
              {booking.status === 'REQUESTED' ? (
                <View style={styles.selectorRow}>
                  <Button title={t('acceptBooking')} onPress={() => acceptBooking.mutate(booking.id)} loading={acceptBooking.isPending} />
                  <Button title={t('rejectBooking')} variant="secondary" onPress={() => rejectBooking.mutate(booking.id)} />
                </View>
              ) : null}
            </View>
          ))}
          <TextField label={t('reasonField')} value={reason} onChangeText={setReason} />
          <Button title={t('cancelRideBtn')} variant="danger" onPress={() => cancelRide.mutate()} loading={cancelRide.isPending} />
        </Card>
      ) : null}

      {isDriver && balance?.payments ? null : null}
      {isDriver ? (
        <DriverPayments rideId={rideId} bookings={bookings} onConfirm={(paymentId) => confirmPayment.mutate(paymentId)} />
      ) : null}
    </Screen>
  );
}

function DriverPayments({
  rideId,
  bookings,
  onConfirm,
}: {
  rideId: string;
  bookings: Booking[];
  onConfirm: (paymentId: string) => void;
}): React.JSX.Element | null {
  const { t, locale } = useI18n();
  const { authedFetch } = useAuth();
  const acceptedIds = bookings.filter((booking) => booking.status === 'ACCEPTED').map((booking) => booking.id);
  const joined = acceptedIds.join(',');

  const balancesQuery = useQuery({
    queryKey: ['driver-balances', rideId, joined],
    queryFn: async (): Promise<BookingBalance[]> => {
      const results = await Promise.allSettled(
        acceptedIds.map((bookingId) => authedFetch<BookingBalance>(`/bookings/${bookingId}/balance`)),
      );
      return results
        .filter((result): result is PromiseFulfilledResult<BookingBalance> => result.status === 'fulfilled')
        .map((result) => result.value);
    },
    enabled: acceptedIds.length > 0,
  });

  const pending: Payment[] = (balancesQuery.data ?? []).flatMap((balance) =>
    balance.payments.filter((payment) => payment.status === 'DECLARED' || payment.status === 'PARTIAL'),
  );
  if (pending.length === 0) return null;
  return (
    <Card>
      <SectionTitle>{t('declarePayment')}</SectionTitle>
      {pending.map((payment) => (
        <View key={payment.id} style={styles.bookingRow}>
          <MutedText>
            {t(METHOD_KEYS[payment.method])} · {formatEur(payment.amountCents, locale)} · {payment.status}
          </MutedText>
          <Button title={t('confirmPayment')} onPress={() => onConfirm(payment.id)} />
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  bookingRow: { gap: spacing.xs, paddingVertical: spacing.sm },
});
