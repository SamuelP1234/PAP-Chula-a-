/**
 * Conversões da garagem no cliente (pré-visualização e validação).
 * A autoridade continua a ser o servidor (Zod + regras de odómetro/consumo);
 * aqui só se evita enviar lixo e mostra-se o derivado antes de guardar.
 */

/** Aceita "12,50", "12.50", " 12,5 €" -> cêntimos inteiros ou null. */
export function parseMoneyToCents(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace('€', '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

/** Aceita preço por litro com até 3 casas: "1,799" -> 1.799 ou null. */
export function parsePricePerLitre(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value > 0 && value <= 100 ? value : null;
}

/** Aceita litros com vírgula/ponto e até 3 casas: "40,5" -> 40.5 ou null. */
export function parseLitres(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value > 0 && value <= 10000 ? value : null;
}

export function parseKm(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, '');
  if (!/^\d+$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** Litros derivados igual ao servidor: valor / preço, 3 casas. */
export function previewLitres(totalCents: number | null, pricePerLitre: number | null): number | null {
  if (totalCents === null || pricePerLitre === null || pricePerLitre <= 0) return null;
  const litres = Math.round(((totalCents / 100 / pricePerLitre) + Number.EPSILON) * 1000) / 1000;
  return litres > 0 ? litres : null;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/** "2026-12-11" -> ISO meio-dia UTC (evita saltos de fuso em date-only). */
export function dateInputToIso(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(`${y}-${m}-${d}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  // Rejeita datas inexistentes normalizadas pelo Date (ex.: 2026-02-31).
  if (date.getUTCFullYear() !== Number(y) || date.getUTCMonth() + 1 !== Number(m) || date.getUTCDate() !== Number(d)) {
    return null;
  }
  return date.toISOString();
}

export function formatEur(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

export function formatDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}
