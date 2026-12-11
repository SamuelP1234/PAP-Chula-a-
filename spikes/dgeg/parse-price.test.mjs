import { test } from "node:test";
import assert from "node:assert/strict";
import {
  unwrapDgegEnvelope,
  parseLocalizedPrice,
  normalizeDgegDateTime,
  normalizeSearchStation,
  normalizeStationFuels,
} from "./parse-price.mjs";

test("parseLocalizedPrice: formatos DGEG observados", () => {
  assert.equal(parseLocalizedPrice("2,124 €/litro"), 2.124);
  assert.equal(parseLocalizedPrice("1,719 €"), 1.719);
  assert.equal(parseLocalizedPrice("1.889"), 1.889);
  assert.equal(parseLocalizedPrice("1.234,56 €"), 1234.56);
  assert.throws(() => parseLocalizedPrice("abc"));
  assert.throws(() => parseLocalizedPrice(""));
});

test("unwrapDgegEnvelope: sucesso e falha", () => {
  assert.deepEqual(unwrapDgegEnvelope({ status: true, mensagem: "sucesso", resultado: [1] }), [1]);
  assert.throws(
    () => unwrapDgegEnvelope({ status: false, mensagem: "Nenhum posto encontrado.", resultado: null }),
    /Nenhum posto encontrado/,
  );
});

test("normalizeDgegDateTime: texto sem fuso", () => {
  assert.equal(normalizeDgegDateTime("2026-12-07 08:00"), "2026-12-07T08:00:00");
  assert.equal(normalizeDgegDateTime("inválido"), null);
});

test("normalizeSearchStation: item sintético com a forma observada", () => {
  const s = normalizeSearchStation({
    Id: 12345, Nome: "POSTO TESTE", Marca: "X", Combustivel: "Gasolina simples 95",
    Preco: "1,800 €", DataAtualizacao: "2026-12-09 09:00", Distrito: "Lisboa",
    Municipio: "Lisboa", Localidade: "Lisboa", Morada: "Rua Teste 1",
    Latitude: 38.7, Longitude: -9.1, Quantidade: 10,
  });
  assert.equal(s.externalId, "12345");
  assert.equal(s.pricePerLitre, 1.8);
  assert.equal(s.isDemo, false);
  assert.equal(s.source, "DGEG");
});

test("normalizeStationFuels: lista de combustíveis do detalhe", () => {
  const fuels = normalizeStationFuels({
    Combustiveis: [
      { TipoCombustivel: "Gasóleo simples", Preco: "2,000 €/litro", DataAtualizacao: "2026-12-07 08:00" },
    ],
  });
  assert.equal(fuels.length, 1);
  assert.equal(fuels[0].pricePerLitre, 2);
  assert.equal(fuels[0].updatedAtLocal, "2026-12-07T08:00:00");
});
