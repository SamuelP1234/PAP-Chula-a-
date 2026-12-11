import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { RoadEvent, RoadEventType } from '@chula/shared-types';
import { ROAD_EVENT_TYPES } from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { Screen } from '../components/Screen';
import { Banner, Button, Card, MutedText, SectionTitle, TextField } from '../components/ui';
import { ApiClientError } from '../lib/api';
import { formatDate } from '../lib/garage';
import { getDevicePosition } from '../lib/geolocation';
import { useAuth } from '../providers/auth';
import { useI18n, type TranslationKey } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

const TYPE_LABELS: Record<RoadEventType, TranslationKey> = {
  OBSTRUCTION: 'alertTypeObstruction',
  ACCIDENT: 'alertTypeAccident',
  WORKS: 'alertTypeWorks',
  CLOSURE: 'alertTypeClosure',
  HEAVY_TRAFFIC: 'alertTypeTraffic',
  DANGER: 'alertTypeDanger',
};

export default function RoadwatchScreen(): React.JSX.Element {
  const { t, locale } = useI18n();
  const { colors } = useAppTheme();
  const { status, authedFetch } = useAuth();
  const queryClient = useQueryClient();

  const [lat, setLat] = useState('41.1579');
  const [lng, setLng] = useState('-8.6291');
  const [applied, setApplied] = useState({ lat: '41.1579', lng: '-8.6291' });
  const [type, setType] = useState<RoadEventType>('OBSTRUCTION');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const path = `/road-events?lat=${applied.lat}&lng=${applied.lng}&radiusKm=25&limit=20`;
  const eventsQuery = useQuery({
    queryKey: ['road-events', path],
    queryFn: () => authedFetch<RoadEvent[]>(path),
    enabled: status === 'authenticated',
  });

  useEffect(() => {
    if (status === 'anonymous') router.replace('/login');
  }, [status]);

  const fail = (caught: unknown): void => {
    setFeedback({
      kind: 'error',
      text:
        caught instanceof ApiClientError
          ? caught.code === 'PossibleDuplicate'
            ? caught.message
            : caught.message
          : t('unexpectedError'),
    });
  };
  const done = async (): Promise<void> => {
    setFeedback({ kind: 'success', text: t('savedGeneric') });
    setLabel('');
    setDescription('');
    await queryClient.invalidateQueries({ queryKey: ['road-events'] });
  };

  const createAlert = useMutation({
    mutationFn: () => {
      const latitude = Number(lat.replace(',', '.'));
      const longitude = Number(lng.replace(',', '.'));
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error(t('requiredFields'));
      return authedFetch<RoadEvent>('/road-events', {
        method: 'POST',
        body: {
          type,
          latitude,
          longitude,
          ...(label.trim() ? { label: label.trim() } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
        },
      });
    },
    onSuccess: done,
    onError: fail,
  });

  const sendFeedback = useMutation({
    mutationFn: (input: { eventId: string; kind: 'confirm' | 'resolve' }) =>
      authedFetch<RoadEvent>(`/road-events/${input.eventId}/feedback`, {
        method: 'POST',
        body: { kind: input.kind },
      }),
    onSuccess: done,
    onError: fail,
  });

  const sendReport = useMutation({
    mutationFn: (eventId: string) =>
      authedFetch(`/reports`, {
        method: 'POST',
        body: {
          targetKind: 'road_event',
          targetId: eventId,
          reason: reportReason.trim() || t('reportAlert'),
        },
      }),
    onSuccess: done,
    onError: fail,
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
        <Text style={[styles.kicker, { color: colors.primary }]}>{t('roadwatch')}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{t('roadwatch')}</Text>
        <MutedText>{t('roadwatchSubtitle')}</MutedText>
        <Button title={t('back')} variant="ghost" onPress={() => router.replace('/home')} />
      </View>

      {feedback ? <Banner kind={feedback.kind}>{feedback.text}</Banner> : null}

      <Card>
        <SectionTitle>{t('createAlert')}</SectionTitle>
        <TextField label={t('latitudeField')} value={lat} onChangeText={setLat} keyboardType="decimal-pad" testID="rw-lat" />
        <TextField label={t('longitudeField')} value={lng} onChangeText={setLng} keyboardType="decimal-pad" testID="rw-lng" />
        <View style={styles.selectorRow}>
          {ROAD_EVENT_TYPES.map((option) => (
            <Button
              key={option}
              title={t(TYPE_LABELS[option])}
              variant={option === type ? 'primary' : 'secondary'}
              onPress={() => setType(option)}
            />
          ))}
        </View>
        <TextField label={t('alertLabelField')} value={label} onChangeText={setLabel} />
        <TextField label={t('alertDescField')} value={description} onChangeText={setDescription} />
        <Button title={t('createAlert')} onPress={() => createAlert.mutate()} loading={createAlert.isPending} />
        <Button
          title={t('useMyLocation')}
          variant="ghost"
          onPress={() => {
            void getDevicePosition().then((position) => {
              if (position) {
                setLat(String(position.latitude));
                setLng(String(position.longitude));
                setApplied({ lat: String(position.latitude), lng: String(position.longitude) });
              }
            });
          }}
        />
        <Button
          title={t('searchStations')}
          variant="secondary"
          onPress={() => setApplied({ lat, lng })}
          loading={eventsQuery.isFetching}
        />
      </Card>

      {eventsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {eventsQuery.isError ? <Banner kind="error">{t('garageLoadError')}</Banner> : null}

      {(eventsQuery.data ?? []).map((event) => (
        <Card key={event.id}>
          <Text style={[styles.eventTitle, { color: colors.text }]}>
            {t(TYPE_LABELS[event.type])}
            {event.label ? ` · ${event.label}` : ''}
          </Text>
          {event.description ? <MutedText>{event.description}</MutedText> : null}
          <MutedText>
            {formatDate(event.createdAt, locale)} · {t('confirmAlert')}: {event.confirmCount} ·{' '}
            {t('resolveAlert')}: {event.resolveCount}
          </MutedText>
          <View style={styles.selectorRow}>
            <Button
              title={t('confirmAlert')}
              onPress={() => sendFeedback.mutate({ eventId: event.id, kind: 'confirm' })}
            />
            <Button
              title={t('resolveAlert')}
              variant="secondary"
              onPress={() => sendFeedback.mutate({ eventId: event.id, kind: 'resolve' })}
            />
          </View>
          <TextField label={t('reasonField')} value={reportReason} onChangeText={setReportReason} />
          <Button
            title={t('reportAlert')}
            variant="ghost"
            onPress={() => sendReport.mutate(event.id)}
            loading={sendReport.isPending}
          />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xl },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  eventTitle: { fontSize: 17, fontWeight: '800' },
});
