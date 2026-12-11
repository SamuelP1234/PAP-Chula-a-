import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { OrsRoutingProvider, RoutingUnavailableError } from './routing.provider';

function configWith(key?: string): ConfigService {
  const values: Record<string, string> = {
    ORS_BASE_URL: 'https://api.example.test',
    ...(key ? { ORS_API_KEY: key } : {}),
  };
  return new ConfigService(values);
}

describe('OrsRoutingProvider', () => {
  it('sem chave: indisponível explicado, sem pedidos', async () => {
    const fetchFn = vi.fn(async () => new Response('{}'));
    const provider = new OrsRoutingProvider(configWith(), fetchFn as never);
    expect(provider.isConfigured()).toBe(false);
    await expect(provider.routeDistanceKm({ latitude: 41, longitude: -8 }, { latitude: 42, longitude: -8 })).rejects.toBeInstanceOf(
      RoutingUnavailableError,
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('com chave: converte metros ORS para km e envia Authorization só no servidor', async () => {
    const fetchFn = vi.fn(async () =>
      new Response(JSON.stringify({ routes: [{ summary: { distance: 12_480 } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const provider = new OrsRoutingProvider(configWith('secret-key'), fetchFn as never);
    const km = await provider.routeDistanceKm(
      { latitude: 41.15, longitude: -8.61 },
      { latitude: 41.25, longitude: -8.7 },
    );
    expect(km).toBe(12.48);
    const calls = (fetchFn as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    const init = (calls[0]?.[1] ?? {}) as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe('secret-key');
  });

  it('geocode interpreta features [lng,lat]', async () => {
    const fetchFn = vi.fn(async () =>
      new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [-8.6291, 41.1579] },
              properties: { label: 'Porto, Portugal' },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const provider = new OrsRoutingProvider(configWith('k'), fetchFn as never);
    await expect(provider.geocode('Porto')).resolves.toEqual([
      { label: 'Porto, Portugal', latitude: 41.1579, longitude: -8.6291 },
    ]);
  });
});
