import { StyleSheet, Text, View } from 'react-native';
import type { FuelStationSummary, FuelType } from '@chula/shared-types';
import { spacing } from '@chula/design-tokens';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

export interface MapLatLng {
  latitude: number;
  longitude: number;
}

export interface StationMapProps {
  center: MapLatLng;
  stations: FuelStationSummary[];
  fuel: FuelType;
  selectedId: string | null;
  onSelect: (stationId: string) => void;
  /** Posição do utilizador (ponto azul), quando a localização foi autorizada. */
  userLocation?: MapLatLng | null;
  /** Centro do mapa após parar de arrastar (para "pesquisar nesta área"). */
  onCenterChange?: (center: MapLatLng) => void;
  height?: number;
}

/**
 * Stub nativo honesto: o mapa nativo (MapLibre RN) exige dev build —
 * bloqueado neste ambiente (DEC-035). A lista/filtros mantêm paridade total;
 * na web, StationMap.web.tsx usa MapLibre GL real.
 */
export function StationMap({ stations, height = 360 }: StationMapProps): React.JSX.Element {
  const { t } = useI18n();
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.box,
        { height, backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.text, { color: colors.text }]}>{t('mapUnavailableNative')}</Text>
      <Text style={[styles.count, { color: colors.textMuted }]}>
        {stations.length} {t('fuelStations')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  text: { fontSize: 15, lineHeight: 22, textAlign: 'center', fontWeight: '600' },
  count: { fontSize: 13 },
});
