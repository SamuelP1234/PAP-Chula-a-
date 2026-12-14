import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { FuelType } from '@chula/shared-types';
import { priceForFuel } from '../lib/fuel';
import type { StationMapProps } from './StationMap';

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Estilo Positron (CARTO/OSM): cinzento claro, sem chave, CORS aberto —
// verificado no browser (o demo do MapLibre só cobre lon 11–12 e o
// OpenFreeMap bloqueia CORS em localhost). Para produção, configurar
// EXPO_PUBLIC_MAP_STYLE_URL com um fornecedor licenciado.
const STYLE_URL =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL ??
  'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

function markerColor(freshness: string): string {
  switch (freshness) {
    case 'current':
      return '#2563eb';
    case 'stale':
      return '#d97706';
    default:
      return '#6b7280';
  }
}

/**
 * Mapa web com MapLibre GL JS (tiles OpenFreeMap/OSM com atribuição).
 * Marcadores clicáveis; fly-to quando muda a seleção ou o centro.
 */
export function StationMap({
  center,
  stations,
  fuel,
  selectedId,
  onSelect,
  userLocation,
  onCenterChange,
}: StationMapProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onCenterChangeRef = useRef(onCenterChange);
  onCenterChangeRef.current = onCenterChange;
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const lastFitKeyRef = useRef<string>('');

  // Criar o mapa uma vez.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    // O Metro web não resolve o worker do MapLibre em dev/export; servimos
    // o ficheiro do worker a partir de public/ (mesma origem) — ver DEC-047.
    try {
      maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
    } catch {
      // Se setWorkerUrl não existir nesta versão, o bundle trata do worker.
    }
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: [center.longitude, center.latitude],
      zoom: 11,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'top-right');
    const handleMoveEnd = (): void => {
      const c = map.getCenter();
      onCenterChangeRef.current?.({ latitude: c.lat, longitude: c.lng });
    };
    map.on('moveend', handleMoveEnd);
    mapRef.current = map;
    return () => {
      map.off('moveend', handleMoveEnd);
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Recriar marcadores quando mudam postos/combustível/seleção.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const marker of markersRef.current) marker.remove();
    markersRef.current = [];

    for (const station of stations) {
      const price = priceForFuel(station, fuel as FuelType);
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = price ? price.pricePerLitre.toFixed(2) : '•';
      element.title = station.name;
      element.style.cssText = [
        'min-width:44px',
        'height:28px',
        'padding:0 8px',
        'border-radius:999px',
        'border:2px solid #ffffff',
        'box-shadow:0 1px 4px rgba(0,0,0,0.35)',
        `background:${price ? markerColor(price.freshness) : '#6b7280'}`,
        'color:#ffffff',
        'font:700 12px system-ui, sans-serif',
        'cursor:pointer',
        station.id === selectedId ? 'transform:scale(1.25)' : '',
      ].join(';');
      element.addEventListener('click', () => onSelectRef.current(station.id));
      const popupHtml = price
        ? `<strong>${escapeHtml(station.name)}</strong><br/>${price.pricePerLitre.toFixed(3)} €/L · ${escapeHtml(price.source)}`
        : `<strong>${escapeHtml(station.name)}</strong>`;
      const marker = new maplibregl.Marker({ element })
        .setLngLat([station.longitude, station.latitude])
        .setPopup(new maplibregl.Popup({ offset: 16, closeButton: false }).setHTML(popupHtml))
        .addTo(map);
      markersRef.current.push(marker);
    }

    // Enquadra os resultados apenas quando a pesquisa muda (não ao selecionar).
    const fitKey = `${fuel}|${stations.map((station) => station.id).join(',')}`;
    if (fitKey !== lastFitKeyRef.current) {
      lastFitKeyRef.current = fitKey;
      if (stations.length === 1) {
        const only = stations[0]!;
        map.flyTo({ center: [only.longitude, only.latitude], zoom: 13, duration: 700 });
      } else if (stations.length > 1) {
        const bounds = new maplibregl.LngLatBounds();
        for (const station of stations) bounds.extend([station.longitude, station.latitude]);
        map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 700 });
      }
    }
  }, [stations, fuel, selectedId]);

  // Ponto azul da posição do utilizador.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    if (!userLocation) return;
    const element = document.createElement('div');
    element.style.cssText =
      'width:18px;height:18px;border-radius:999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 1px 6px rgba(15,23,42,0.45)';
    userMarkerRef.current = new maplibregl.Marker({ element })
      .setLngLat([userLocation.longitude, userLocation.latitude])
      .addTo(map);
    return () => {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
    };
  }, [userLocation?.latitude, userLocation?.longitude]);

  // Voar para o posto selecionado / novo centro.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const selected = stations.find((station) => station.id === selectedId);
    const target = selected ?? center;
    map.flyTo({
      center: [target.longitude, target.latitude],
      zoom: Math.max(map.getZoom(), 12),
      duration: 700,
    });
    // Só quando muda a seleção ou o centro explícito.
  }, [selectedId, center.latitude, center.longitude]);

  return <div ref={containerRef} style={{ width: '100%', height: 360, borderRadius: 20, overflow: 'hidden' }} />;
}
