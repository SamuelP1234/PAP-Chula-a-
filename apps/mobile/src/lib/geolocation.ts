/**
 * Posição do dispositivo onde disponível.
 * Web: navigator.geolocation. Nativo Expo Go/dev build sem expo-location
 * instalado devolve null e a UI mantém coordenadas manuais (fallback honesto).
 */
export async function getDevicePosition(): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
  return new Promise((resolvePromise) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolvePromise({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      () => resolvePromise(null),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

export function externalMapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}
