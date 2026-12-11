# FASE 0 — Investigação de Fontes e Spikes (PLA-007…PLA-010)

| Campo | Valor |
|---|---|
| Data | 11 de dezembro de 2026 |
| Âmbito | PLA-007 (combustível PT), PLA-008 (mapas/routing/push), PLA-009 (MapLibre/Expo), PLA-010 (Prisma/PostGIS) |
| Método | Documentação/fontes oficiais + probes HTTP reais à DGEG + spike de código executado localmente |
| Resultado global | **PLA-007 concluída** (fonte PT viável com condições); **PLA-008 documental concluída** (candidatos escolhidos, quotas a reconfirmar no registo); **PLA-009/010 prontos a executar** — dependem de ambiente (dev build/emulador e Docker), não presumidos |

## 1. Ambiente local verificado (nesta máquina, 11/12/2026)

| Ferramenta | Versão observada |
|---|---|
| Node.js | v24.14.0 |
| npm | 11.9.0 |
| Git | 2.50.1 (Apple Git) |
| pnpm | **ausente** — ativar via Corepack ou instalar antes de INF-001 |
| Docker | **ausente** — INF-002 (PostgreSQL+PostGIS local) bloqueado até instalar Docker Desktop ou alternativa equivalente |

## 2. PLA-007 — Fonte oficial de preços (Portugal): DGEG

### 2.1 Factos verificados por probe (hoje)

O sítio oficial `https://precoscombustiveis.dgeg.gov.pt/` expõe endpoints JSON sem chave, com envelope `{status, mensagem, resultado, token}`:

| Endpoint | Parâmetros usados na probe | Resposta observada |
|---|---|---|
| `GET /api/PrecoComb/PesquisarPostos` | `idsTiposComb=3201&idDistrito=11&qtdPorPagina=3&pagina=1` | Lista de postos: `Id, Nome, Marca, Combustivel, Preco` (texto, ex.: `"1,719 €"`), `DataAtualizacao`, `Latitude/Longitude`, `Quantidade` (total) |
| `GET /api/PrecoComb/GetDadosPosto?id=65949` | id de posto | Ficha completa: morada com lat/lng, horários, serviços e `Combustiveis[{TipoCombustivel, Preco:"2,124 €/litro", DataAtualizacao:"2026-12-07 08:00"}]` (valores de exemplo da probe, não são preços atuais garantidos) |
| `GET /api/PrecoComb/GetTiposCombustiveis` | — | Taxonomia com IDs (ex.: Gasóleo simples `2101`, Gasolina simples 95 `3201` — confirmar pelo endpoint, não por constantes de terceiros) |
| `GET /api/PrecoComb/GetDistritos` / `GetMarcas` | — | Taxonomias de distritos/marcas com IDs |

### 2.2 Termos de reutilização (aviso oficial no sítio)

A política publicada no sítio oficial afirma (síntese fiel): a informação é gratuita e pode ser utilizada livremente; a reutilização deve identificar a **DGEG como fonte**, indicar a **data-hora da última atualização** e reproduzir fielmente a informação. Existe nota de proteção por direitos de autor/legislação aplicável no mesmo aviso.

- Um projeto comunitário não oficial que consome estes endpoints afirma que a DGEG proibiria uso comercial. **Regra desta PAP:** vale o aviso oficial primário; a PAP é académica/não comercial; ainda assim, enviar e-mail de confirmação para **precoscombustiveis@dgeg.gov.pt** antes da submissão final e arquivar a resposta (tarefa `FUEL-001.0`).
- Atribuição obrigatória na UI/API: `Fonte: DGEG — Preços dos Combustíveis · dados de <DataAtualizacao>`.

### 2.3 Riscos e mitigação no adaptador

| Risco | Mitigação (FUEL-001) |
|---|---|
| Endpoints não documentados como API pública podem mudar | Testes de contrato com fixtures (ver §5); cache e fallback; nunca scraping frágil do HTML |
| Preços como texto localizado (`"2,124 €/litro"`) | Parser dedicado testado (§5) |
| `DataAtualizacao` sem fuso horário | Interpretar como **Europe/Lisbon** no backend e gravar UTC; testes DST |
| Sem SLA/quota publicada | Polling espaçado e paginado, cache servidor, respeito por `Retry-After`/erros; nenhuma martelada por cliente |

**Decisão:** adaptador `DgegFuelSource` é a fonte primária PT do MVP (DEC-031). DEMO só se o adaptador falhar em runtime ou fora de PT.

## 3. PLA-008/009 — Mapas, routing e Expo

### 3.1 MapLibre React Native (documentação oficial consultada)

Factos da página *Expo Setup* (`maplibre.org/maplibre-react-native/docs/setup/expo`, acedida em 11/12/2026):

- **Não funciona em Expo Go** (requer código nativo). Instalação com `npx expo install @maplibre/maplibre-react-native`.
- Adicionar o plugin `"@maplibre/maplibre-react-native"` a `expo.plugins` em `app.json/app.config` e **reconstruir** a app (dev build).
- No iOS, o plugin adiciona `$MLRN.post_install(installer)` ao `Podfile` (`post_install`); no Android serve personalizações.

**Decisão (DEC-032):** candidato a mapa = MapLibre RN em **dev build Expo** (coerente com DEC-023). O spike PLA-009 só fecha quando uma app mínima com mapa + marcador correr num emulador/dispositivo — **não executado** nesta investigação documental.

### 3.2 Tiles e atribuição

MapLibre é o renderizador; falta escolher a fonte de tiles/estilo com licença e quota adequadas ao volume da PAP. Regras a fechar no spike:

- Atribuição visível `© OpenStreetMap contributors` (e ao fornecedor de tiles, se aplicável).
- A *Tile Usage Policy* da OSM pede uso responsável dos servidores públicos; uso pesado exige servidor próprio ou fornecedor contratado — **não** usar `tile.openstreetmap.org` como backend de produção de uma app distribuída sem verificar a política atual.
- Critérios de saída do spike: URL de estilo escolhida registada, atribuição no ecrã, comportamento offline/cache definido.

### 3.3 Routing/geocoding — OpenRouteService (candidato)

Documentação/planos oficiais HeiGIT consultados em 11/12/2026 indicam plano *Standard* gratuito com chave de conta e limites diários por endpoint (directions/geocoding), a **reconfirmar no dashboard no registo** (as quotas mudam; não fixar números no código). Decisão de arquitetura:

- Chave **só no servidor** (nunca no bundle mobile); chamadas através do `RoutingProvider` do Volume VII.
- Atribuição OpenStreetMap/openrouteservice conforme termos vigentes no registo.
- Sem chave/quota: fallback manual (distância declarada rotulada, RN já previsto) — o MVP não fica bloqueado.

## 4. PLA-010 — Prisma + PostGIS

Documentação oficial Prisma consultada em 11/12/2026 mostra evolução recente: páginas da geração **ORM 8** documentam uma extensão PostGIS (`@prisma/orm-extension-postgis`) com coluna `postgis.Geometry(4326)`, valores GeoJSON (`point(lng,lat)`), índice GIST e operações `dwithin`/`distanceSphere`; páginas mais antigas (SafeQL) afirmam que dados geográficos não eram suportados. Conclusão de spike documental:

- A resposta depende da **geração/versão escolhida ao criar o projeto** — não misturar documentação de gerações.
- Estratégia v1.0 (DEC-033): no spike de código (com Docker), testar primeiro a extensão PostGIS da geração atual do projeto; se instável, fallback já previsto: `lat/lng` + coluna `geography` via `Unsupported(...)`/SQL bruto parametrizado para `ST_DWithin` e distâncias. As transações com `FOR UPDATE` usam SQL bruto em qualquer caminho.
- Docker ausente nesta máquina (§1) ⇒ PLA-010 **não executado**; próximo passo é instalar Docker Desktop e correr as subtarefas de PLA-010.

## 5. Spike executado — parser DGEG

Artefacto: `spikes/dgeg/parse-price.mjs` (+ testes `parse-price.test.mjs`), sem dependências.

```bash
node --test spikes/dgeg/parse-price.test.mjs
# Resultado real em 11/12/2026: 5 testes, 5 pass, 0 fail
```

Cobre: preços localizados (`2,124 €/litro` → `2.124`), envelope de erro, data/hora sem fuso (texto normalizado, conversão para UTC é do backend), normalização de estação de pesquisa e de combustíveis do detalhe. É a base do futuro `DgegFuelSource`; não é ainda o adaptador de ingestão (paginação/cache ficam para FUEL-002).

## 6. Estado das tarefas da Fase 0

| Tarefa | Estado | Evidência |
|---|---|---|
| PLA-007 Fonte PT | ✅ Concluída (documental+probe) | Este relatório §2; DEC-031 |
| PLA-008 Fichas fornecedores | ✅ Documental; quotas reconfirmar no registo | §3; DEC-032 |
| PLA-009 Spike MapLibre/Expo | ⏳ Pronto a executar (requer dev build/emulador) | §3.1 — critérios de saída definidos |
| PLA-010 Spike Prisma/PostGIS | ⏳ Pronto a executar (requer Docker) | §4; DEC-033 |
| PLA-002 Orientador/calendário | ❌ Pendente do utilizador/escola | Volume XIII PEND-01 |

Sequência seguinte recomendada: instalar Docker Desktop + ativar pnpm (Corepack) → executar PLA-010 → PLA-009 → enviar e-mail de confirmação DGEG (`FUEL-001.0`) → iniciar INF-001/S1.

## 7. Execução dos spikes (11/12/2026, sessão seguinte)

Ambiente então confirmado: Node v24.14.0, **Docker Desktop arrancado (server 29.10.1)**, **pnpm 12.29.0 via Corepack**, Xcode 26.3 com simuladores iOS disponíveis; **SDK Android ausente** (sem `platform-tools`/emulador); CocoaPods instalado via Ruby 3.3.14 do `mise` (por defeito o Ruby de sistema é 2.6 e o Homebrew tem dono incompatível).

### 7.1 PLA-010 — PostGIS + concorrência: ✅ EXECUTADO (`spikes/postgis/`)

```text
PASS 1 inserir geography
PASS 2 ST_DWithin 5km encontrou: 1
PASS 3 segunda transação bloqueada: canceling statement due to lock timeout
PASS 4 após COMMIT, B obtém o lock
PASS 5 concorrência: aceites=1/10 (esperado 1)
SPIKE PLA-010 OK
```

Nota de plataforma: a imagem oficial `postgis/postgis:17-3.5` não publica manifest arm64; em Apple Silicon corre com `platform: linux/amd64` (emulação) — suficiente para dev local/spike, a rever para staging. Isto valida **PostGIS + estratégia transacional SQL** (RN-RID-02); a camada Prisma (extensão ORM 8 vs. SQL bruto) decide-se no scaffold INF-003 (DEC-033).

### 7.2 PLA-009 — MapLibre/Expo: ⚠️ PARCIAL — build bloqueado por incompatibilidade alheia

Executado em `spikes/maplibre-app/` (Expo SDK 58.1.2, `@maplibre/maplibre-react-native` 11.5.2, `expo-dev-client`):

- ✅ `create-expo-app` + `expo install` (plugin adicionado a `app.json`); `tsc --noEmit` limpo com a API v11 (`Map`/`Camera`/`initialViewState`).
- ✅ `pod install` conclui e os Pods do MapLibre **compilam e empacotam** (`Packaging @maplibre/maplibre-react-native`).
- ❌ O build completo iOS falha antes de instalar: `expo-modules-jsi` (11.5.x/58.0.24, `JavaScriptObject.swift:946`) — *sending 'slot' risks causing data races* com o Xcode 26.3. Foram tentados `expo install --fix`, `SWIFT_STRICT_CONCURRENCY=minimal` e forçar Swift 5.0 nos targets `Expo`/`ExpoModulesJSI` (incl. patch local do podspec no spike) — o erro persiste. É incompatibilidade **Expo SDK 58 × Xcode 26.3**, não do MapLibre.

**Conclusão PLA-009:** MapLibre em dev build está validado até ao nível de compilação nativa; a app completa exige uma combinação SDK/Xcode suportada (fix upstream Expo, Xcode anterior, ou Android com SDK instalado). Tarefa de scaffold (INF-001) deve registar a combinação escolhida e reexecutar este spike — não bloquear S1 por isto.

### 7.3 Estado atualizado das tarefas

| Tarefa | Estado agora |
|---|---|
| PLA-007 | ✅ Concluída |
| PLA-008 | ✅ Documental (quotas ORS reconfirmar no registo de conta) |
| PLA-009 | ⚠️ Parcial executada — bloqueio Expo×Xcode documentado em §7.2 |
| PLA-010 | ✅ Executada (PostGIS+concorrência); camada Prisma decide-se em INF-003 |
| PLA-002 | ❌ Aguarda orientador/calendário (marco de 15/02 já registado em DEC-034) |
