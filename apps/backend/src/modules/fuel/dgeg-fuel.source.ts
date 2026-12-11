import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { FuelType } from '@chula/shared-types';

/**
 * Adaptador DGEG (FUEL-001, DEC-031). Fonte primária PT: endpoints JSON
 * públicos verificados por probe em 11/12/2026 e revalidados ao vivo.
 * Sem chave; atribuição obrigatória na API/UI; e-mail de confirmação
 * FUEL-001.0 antes da submissão final.
 */
export interface DgegFuelTypeEntry {
  id: number;
  label: string;
  roadFuel: boolean;
}

export interface FuelStationObservation {
  externalId: string;
  name: string;
  brand: string | null;
  address: string | null;
  municipality: string | null;
  district: string | null;
  latitude: number;
  longitude: number;
  fuelType: FuelType;
  fuelLabel: string | null;
  pricePerLitre: number;
  /** UTC derivado de Europe/Lisbon; null se a fonte não trouxer data válida. */
  sourceUpdatedAt: Date | null;
}

export interface FuelPriceSource {
  listFuelTypes(): Promise<DgegFuelTypeEntry[]>;
  searchStations(input: {
    fuelId: number;
    page: number;
    pageSize: number;
  }): Promise<{ total: number; stations: FuelStationObservation[] }>;
}

export const FUEL_PRICE_SOURCE = Symbol('FUEL_PRICE_SOURCE');

/** Rótulos preferidos por tipo interno, confirmados na taxonomia ao vivo. */
const PREFERRED_LABELS: Partial<Record<FuelType, string>> = {
  diesel: 'Gasóleo simples',
  gasoline_95: 'Gasolina simples 95',
  gasoline_98: 'Gasolina 98',
  lpg: 'GPL Auto',
};

/** Escolhe, da taxonomia da fonte, um ID rodoviário por tipo interno. */
export function selectFuelTypes(
  entries: DgegFuelTypeEntry[],
): Partial<Record<FuelType, DgegFuelTypeEntry>> {
  const selected: Partial<Record<FuelType, DgegFuelTypeEntry>> = {};
  for (const [fuelType, label] of Object.entries(PREFERRED_LABELS) as [FuelType, string][]) {
    const match = entries.find(
      (entry) => entry.roadFuel && entry.label.trim().toLowerCase() === label.toLowerCase(),
    );
    if (match) selected[fuelType] = match;
  }
  return selected;
}

export function mapFuelLabelToType(label: string | null | undefined): FuelType {
  const normalized = (label ?? '').trim().toLowerCase();
  if (normalized.includes('gasóleo') || normalized.includes('gasoleo') || normalized.includes('biodiesel')) {
    return 'diesel';
  }
  if (normalized.includes('gpl')) return 'lpg';
  if (normalized.includes('gasolina')) {
    return normalized.includes('98') ? 'gasoline_98' : 'gasoline_95';
  }
  if (normalized.includes('elétric') || normalized.includes('eletric')) return 'electric';
  return 'other';
}

/** "2,124 €/litro" / "1.889" -> número (lógica validada no spike PLA-007). */
export function parseLocalizedPrice(value: unknown): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) throw new Error(`Preço inválido: ${value}`);
    return value;
  }
  if (typeof value !== 'string') throw new Error('Preço DGEG não é texto nem número.');
  const cleaned = value
    .trim()
    .replace(/€\/litro/gi, '')
    .replace(/eur\/l(?:itro)?/gi, '')
    .replace(/€/g, '')
    .replace(/\s+/g, '');
  if (!cleaned) throw new Error('Preço DGEG vazio.');
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`Preço DGEG não interpretável: ${value}`);
  return parsed;
}

function lisbonOffsetMs(utcMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(utcMs));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * Converte "2026-12-07 08:00" (hora local Europe/Lisbon, sem fuso na fonte)
 * para o instante UTC correto, incluindo horário de verão, sem depender do
 * fuso da máquina que corre o servidor.
 */
export function lisbonLocalToUtc(value: string | null | undefined): Date | null {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const [, y, mo, d, h, mi, s = '00'] = match;
  const naiveUtc = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
  let utc = naiveUtc - lisbonOffsetMs(naiveUtc);
  // Segunda passagem cobre a fronteira de mudança de hora.
  utc = naiveUtc - lisbonOffsetMs(utc);
  const date = new Date(utc);
  return Number.isNaN(date.getTime()) ? null : date;
}

interface DgegEnvelope<T> {
  status: boolean;
  mensagem?: string;
  resultado: T;
}

@Injectable()
export class DgegFuelSource implements FuelPriceSource {
  private readonly logger = new Logger(DgegFuelSource.name);
  private readonly baseUrl: string;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.baseUrl = config.get<string>('DGEG_BASE_URL', 'https://precoscombustiveis.dgeg.gov.pt').replace(/\/$/, '');
  }

  async listFuelTypes(): Promise<DgegFuelTypeEntry[]> {
    const raw = await this.get<unknown[]>('/api/PrecoComb/GetTiposCombustiveis');
    return raw
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((item) => ({
        id: Number(item.Id),
        label: String(item.Descritivo ?? ''),
        roadFuel: item.fl_rodoviario === true,
      }))
      .filter((entry) => Number.isFinite(entry.id) && entry.label.length > 0);
  }

  async searchStations(input: {
    fuelId: number;
    page: number;
    pageSize: number;
  }): Promise<{ total: number; stations: FuelStationObservation[] }> {
    const query = new URLSearchParams({
      idsTiposComb: String(input.fuelId),
      qtdPorPagina: String(input.pageSize),
      pagina: String(input.page),
    });
    const raw = await this.get<unknown[]>(`/api/PrecoComb/PesquisarPostos?${query.toString()}`);
    const stations: FuelStationObservation[] = [];
    let total = 0;
    for (const item of raw) {
      if (typeof item !== 'object' || item === null) continue;
      const record = item as Record<string, unknown>;
      total = Math.max(total, Number(record.Quantidade ?? 0) || 0);
      const latitude = Number(record.Latitude);
      const longitude = Number(record.Longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      let pricePerLitre: number;
      try {
        pricePerLitre = parseLocalizedPrice(record.Preco);
      } catch {
        this.logger.warn(`Preço DGEG ignorado (posto ${String(record.Id ?? '?')}).`);
        continue;
      }
      const label = typeof record.Combustivel === 'string' ? record.Combustivel : null;
      stations.push({
        externalId: String(record.Id ?? ''),
        name: String(record.Nome ?? 'Posto sem nome'),
        brand: record.Marca ? String(record.Marca) : null,
        address: record.Morada ? String(record.Morada) : null,
        municipality: record.Municipio ? String(record.Municipio) : null,
        district: record.Distrito ? String(record.Distrito) : null,
        latitude,
        longitude,
        fuelType: mapFuelLabelToType(label),
        fuelLabel: label,
        pricePerLitre,
        sourceUpdatedAt: lisbonLocalToUtc(
          typeof record.DataAtualizacao === 'string' ? record.DataAtualizacao : null,
        ),
      });
    }
    return { total, stations };
  }

  private async get<T>(path: string): Promise<T> {
    // A DGEG demora frequentemente >10 s em páginas grandes (observado ao vivo
    // em 11/12/2026); 30 s com uma repetição em aborto/erro de rede.
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30_000);
      try {
        const response = await fetch(`${this.baseUrl}${path}`, {
          headers: { Accept: 'application/json', 'User-Agent': 'ChulaAi-PAP/0.1 (FUEL-001 adapter)' },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`DGEG respondeu HTTP ${response.status} em ${path}.`);
        }
        const payload = (await response.json()) as DgegEnvelope<T>;
        if (payload.status !== true) {
          throw new Error(payload.mensagem ?? 'DGEG devolveu status=false.');
        }
        return payload.resultado;
      } catch (error) {
        lastError = error;
        const retryable =
          error instanceof Error &&
          (error.name === 'AbortError' || error.message.includes('fetch failed'));
        if (!retryable || attempt === 1) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1_000));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Falha ao contactar a DGEG.');
  }
}
