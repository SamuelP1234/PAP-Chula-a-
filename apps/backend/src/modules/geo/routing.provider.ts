import { HttpStatus, Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiException } from '../../common/api-exception';

export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface GeocodeResult {
  label: string;
  latitude: number;
  longitude: number;
}

export interface RoutingProvider {
  isConfigured(): boolean;
  geocode(query: string): Promise<GeocodeResult[]>;
  /** Distância rodoviária em km entre dois pontos. */
  routeDistanceKm(from: LatLng, to: LatLng): Promise<number>;
}

export const ROUTING_PROVIDER = 'ROUTING_PROVIDER';

export class RoutingUnavailableError extends ApiException {
  constructor() {
    super(
      'ROUTING_NOT_CONFIGURED',
      HttpStatus.SERVICE_UNAVAILABLE,
      'Routing/geocoding ainda não configurado (ORS_API_KEY em falta). Use distâncias declaradas rotuladas.',
    );
    this.name = 'RoutingUnavailableError';
  }
}

type FetchFn = typeof fetch;

/**
 * OpenRouteService (DEC-032/045): chave só no servidor. A base atual é
 * https://api.heigit.org/openrouteservice (api.openrouteservice.org foi
 * desligado pela HeiGIT a 25/11/2026; directions confirmado ao vivo).
 * O caminho de geocoding por texto devolve 404 nesse host à data da
 * verificação — geocode() traduz isso em 502 explicado. Sem chave lança
 * RoutingUnavailableError — a API de viagens expõe 503 explicado em vez de
 * inventar distâncias/tempos. Quotas confirmam-se no registo da conta.
 */
@Injectable()
export class OrsRoutingProvider implements RoutingProvider {
  private readonly fetchFn: FetchFn;

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Optional() fetchFn?: FetchFn,
  ) {
    this.fetchFn = fetchFn ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('ORS_API_KEY'));
  }

  async geocode(query: string): Promise<GeocodeResult[]> {
    const payload = await this.request<unknown>(
      `/geocode/search?text=${encodeURIComponent(query)}&size=5`,
    );
    const features = (payload as { features?: unknown[] })?.features ?? [];
    const results: GeocodeResult[] = [];
    for (const feature of features) {
      const item = feature as {
        geometry?: { coordinates?: unknown };
        properties?: { label?: unknown };
      };
      const coordinates = item.geometry?.coordinates;
      if (!Array.isArray(coordinates) || coordinates.length < 2) continue;
      const longitude = Number(coordinates[0]);
      const latitude = Number(coordinates[1]);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      results.push({
        label: typeof item.properties?.label === 'string' ? item.properties.label : query,
        latitude,
        longitude,
      });
    }
    return results;
  }

  async routeDistanceKm(from: LatLng, to: LatLng): Promise<number> {
    const payload = await this.request<unknown>('/v2/directions/driving-car', {
      method: 'POST',
      body: JSON.stringify({
        coordinates: [
          [from.longitude, from.latitude],
          [to.longitude, to.latitude],
        ],
      }),
    });
    const routes = (payload as { routes?: Array<{ summary?: { distance?: unknown } }> })?.routes;
    const meters = Number(routes?.[0]?.summary?.distance);
    if (!Number.isFinite(meters) || meters <= 0) {
      throw new ApiException(
        'ROUTING_FAILED',
        HttpStatus.BAD_GATEWAY,
        'O fornecedor de routing não devolveu uma distância válida.',
      );
    }
    return Math.round((meters / 1000) * 100) / 100;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const apiKey = this.config.get<string>('ORS_API_KEY');
    if (!apiKey) throw new RoutingUnavailableError();
    const base = this.config.get<string>('ORS_BASE_URL', 'https://api.heigit.org/openrouteservice').replace(/\/$/, '');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await this.fetchFn(`${base}${path}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          Authorization: apiKey,
          ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
          ...init?.headers,
        },
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new ApiException(
          'ROUTING_FAILED',
          HttpStatus.BAD_GATEWAY,
          `Fornecedor de routing respondeu HTTP ${response.status}.`,
        );
      }
      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(
        'ROUTING_FAILED',
        HttpStatus.BAD_GATEWAY,
        'Não foi possível contactar o fornecedor de routing.',
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
