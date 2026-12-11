// Spike PLA-007 (Fase 0) — parsing defensivo de respostas DGEG observadas em 11/12/2026.
// Não é o adaptador final: serve para validar formato e fixar testes de contrato.

export class DgegEnvelopeError extends Error {
  constructor(message) {
    super(message);
    this.name = "DgegEnvelopeError";
  }
}

/** Desembrulha { status, mensagem, resultado } da DGEG. */
export function unwrapDgegEnvelope(payload) {
  if (!payload || typeof payload !== "object" || !("status" in payload)) {
    throw new DgegEnvelopeError("Resposta DGEG sem envelope esperado.");
  }
  if (payload.status !== true) {
    throw new DgegEnvelopeError(payload.mensagem ?? "DGEG devolveu status=false.");
  }
  return payload.resultado ?? null;
}

/**
 * Converte preços localizados ("2,124 €/litro", "1.889 €") para número EUR/L.
 * Ambiguidade de milhar/decimal é resolvida para PT: se houver vírgula e ponto,
 * assume vírgula decimal e remove pontos de milhar. Preços de combustível < 10 €/L
 * tornam a forma só-ponto praticamente decimal no contexto DGEG.
 */
export function parseLocalizedPrice(value) {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) throw new Error(`Preço inválido: ${value}`);
    return value;
  }
  if (typeof value !== "string") throw new Error("Preço DGEG não é texto nem número.");
  const cleaned = value
    .trim()
    .replace(/€\/litro/gi, "")
    .replace(/eur\/l(?:itro)?/gi, "")
    .replace(/€/g, "")
    .replace(/\s+/g, "");
  if (!cleaned) throw new Error("Preço DGEG vazio.");
  let normalized;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(",")) {
    normalized = cleaned.replace(",", ".");
  } else {
    normalized = cleaned;
  }
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Preço DGEG não interpretável: ${value}`);
  return n;
}

/** Data/hora DGEG ("2026-12-07 08:00") sem fuso na fonte. Devolve texto normalizado; conversão Europe/Lisbon→UTC é do adaptador backend. */
export function normalizeDgegDateTime(value) {
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = "00"] = m;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}`;
}

/** Normaliza um item de PesquisarPostos (verificado por probe em 11/12/2026). */
export function normalizeSearchStation(raw) {
  if (!raw || typeof raw !== "object") throw new Error("Estação inválida.");
  return {
    externalId: raw.Id != null ? String(raw.Id) : null,
    name: raw.Nome ?? null,
    brand: raw.Marca ?? null,
    fuelLabel: raw.Combustivel ?? null,
    pricePerLitre: raw.Preco != null ? parseLocalizedPrice(raw.Preco) : null,
    updatedAtLocal: normalizeDgegDateTime(raw.DataAtualizacao),
    district: raw.Distrito ?? null,
    municipality: raw.Municipio ?? null,
    locality: raw.Localidade ?? null,
    address: raw.Morada ?? null,
    latitude: typeof raw.Latitude === "number" ? raw.Latitude : null,
    longitude: typeof raw.Longitude === "number" ? raw.Longitude : null,
    isDemo: false,
    source: "DGEG",
  };
}

/** Normaliza os combustíveis de GetDadosPosto. */
export function normalizeStationFuels(rawDetail) {
  const fuels = Array.isArray(rawDetail?.Combustiveis) ? rawDetail.Combustiveis : [];
  return fuels.map((f) => ({
    fuelLabel: f.TipoCombustivel ?? null,
    pricePerLitre: f.Preco != null ? parseLocalizedPrice(f.Preco) : null,
    updatedAtLocal: normalizeDgegDateTime(f.DataAtualizacao),
    source: "DGEG",
    isDemo: false,
  }));
}
