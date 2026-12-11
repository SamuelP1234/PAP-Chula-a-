# VOLUME V — Arquitetura Tecnológica

## 1. Decisão (DEC-023) e princípios

Monólito modular, monorepo, TypeScript ponta a ponta. Simplicidade deliberada para uma PAP: três apps partilham tipos/validação; backend único; BD PostgreSQL+PostGIS; integrações externas atrás de adaptadores substituíveis. Sem microserviços, sem fila complexa no MVP (jobs simples no servidor para expiração/lembretes).

```mermaid
flowchart TB
  MOB[Expo mobile] --> API[API NestJS /v1]
  ADM[Admin React+Vite] --> API
  API --> MOD[Modulos: auth users vehicles rides costs payments fuel roadwatch dashboard notifications admin common]
  MOD --> DB[(PostgreSQL + PostGIS)]
  MOD --> ADAPT[Adaptadores: Routing/Geocode · FuelSource · Push · Email · PDF]
  ADAPT --> EXT[Fornecedores validados em spike / DEMO rotulado]
```

## 2. Estrutura do repositório

```text
apps/mobile/        Expo Router, ecrãs SCR, TanStack Query, Zustand só estado local UI
apps/backend/       NestJS modular (controllers→services→repos Prisma/SQL bruto)
apps/admin/         React+Vite, RBAC por papel servidor
packages/shared-types/ DTOs e enums partilhados (jatos: booking, payment, road event)
packages/shared-validation/ Zod schemas reutilizáveis cliente/servidor
packages/config/    ESLint/TS/prettier partilhados
packages/design-tokens/ cores/espaçamentos dos dois temas
infra/docker-compose.yml  PostgreSQL+PostGIS local, mailpit (dev)
.github/workflows/  lint/typecheck/test/build
docs/               esta especificação
```

## 3. Módulos backend e dependências

| Módulo | Responsabilidade | Depende de |
|---|---|---|
| `auth`, `users` | Conta, sessões, verificação, perfil, privacidade | mail adapter, auditoria |
| `vehicles`, `refuelling`, `expenses`, `maintenance` | MyGarage e registos | fuel (preço sugerido), notifications (lembretes) |
| `rides`, `bookings`, `costs` | Viagens públicas, pedidos transacionais, quotas versionadas | vehicles, notifications, routing adapter |
| `payments` | Declarações/confirmações, saldos, PDF | rides/costs, notifications |
| `fuel-stations`, `fuel-prices` | Postos, preços com proveniência, cache | FuelSource adapters (PT primeiro) |
| `road-events` | Alertas MVP-lite, TTL, confirmações, moderação | notifications, admin/reports |
| `dashboard` | Agregados próprios e recomendações | vehicles/refuelling/expenses/rides |
| `notifications` | Inbox, push tokens, preferências, e-mail transacional | users |
| `admin`, `reports`, `audit` | RBAC mínimo, moderação, logs | todos (leitura mascarada) |
| `common`, `database` | Erros, paginação, Prisma, transações, jobs | — |

Camadas: controller valida DTO → service aplica regra RN → repository transaciona → eventos de domínio alimentam notificações/auditoria. Autorização sempre no servidor, nunca só na UI.

## 4. Prisma + PostGIS (gate de spike INF)

Prisma cobre CRUD e transações interativas. Geografia (`geography(Point,4326)`), distâncias em SQL e `SELECT … FOR UPDATE` na aceitação usam SQL parametrizado via Prisma `$queryRaw` — sem ORM paralelo. Spike obrigatório: confirmar no início (INF-003) versão Expo/MapLibre, Prisma/PostGIS local via Docker e bloqueio de linha sob concorrência (teste TC-RID-02 em miniatura). Se MapLibre falhar no Expo escolhido, fallback documentado: mapa nativo alternativo + mesma lista acessível, sem mudar a API. Investigação de 11/12/2026 (`06_FASE0_…`, DEC-033): a documentação Prisma ORM 8 já apresenta extensão PostGIS com `Geometry(4326)`; o spike decide entre extensão da geração instalada e fallback SQL bruto — não misturar gerações de documentação.

## 5. Adaptadores externos (Volume VII detalha contratos)

`RoutingProvider` (distância/tempo/geocode), `FuelPriceSource` por país, `PushProvider`, `EmailProvider`, `PdfGenerator`. Cada um: interface interna, timeout curto, cache quando aplicável, circuitos de falha com resposta honesta (manual/cache/ indisponível/DEMO). Nenhuma chave em código; `.env.example` sem segredos; segredos reais só no ambiente.

## 6. Ambientes, CI/CD e operação mínima

Ambientes `local`, `staging` (demo), `prod` (só se houver hosting aprovado) com BDs separadas. GitHub Actions: lint + typecheck + unit/integração + build mobile/admin. Docker local reprodutível; backups e restore testados (Volume XI). Hosting/custo não são presumidos: selecionar após spike com critérios (HTTPS, Postgres gerido ou VM simples, backups, custo PAP) e registar a decisão.

## 7. Tabela de validação tecnológica

| Tecnologia | Finalidade | Alternativa | Risco | Estado |
|---|---|---|---|---|
| Expo + Expo Router + TS strict | Mobile Android/iOS | RN bare | MapLibre exige dev build | PROPOSTA→spike |
| TanStack Query + Zustand (UI) | Cache/estado servidor vs local | Redux | Sobre-estado | PROPOSTA |
| React Hook Form + Zod | Formulários/validação partilhada | Formik | — | PROPOSTA |
| NestJS + OpenAPI | API modular tipada | Express puro | Curva de aprendizagem | PROPOSTA→spike |
| PostgreSQL+PostGIS+Prisma | Relacional+geo | SQL puro | Prisma/geo (mitigado §4) | PROPOSTA→spike |
| React+Vite (admin) | Painel web | Next.js | — | PROPOSTA |
| MapLibre + OSM/ORS candidatos | Mapa/rotas | Pagar fornecedor | Licença/quota/Expo | PROPOSTA→spike |
| Expo Notifications + e-mail SMTP/provider | Push/transacional | FCM direto | Permissões/quotas | PROPOSTA→spike |

## 8. Erros, logs, performance

Erro API único `{code,message,details?,requestId}` (Vol. VII). Logs estruturados sem PII/segredos/tokens; `requestId` em todas as respostas. Paginação cursor/offset consistente ≤50. Jobs (expiração RoadWatch/pedidos, lembretes) idempotentes e registados — falhar um job não pode deixar estado preso sem saída manual admin.

## 9. Instruções obrigatórias para programador/IA futura

*(PM §19, normativo nesta baseline.)* Antes de codificar uma tarefa: ler RF/RN/SCR/API/TC ligados, apresentar plano (ficheiros, dependências, riscos, testes) e não inventar APIs/regras/preços. Não implementar pagamentos reais, camada social, subscrições nem OBD/navegação; não expor segredos; validação/autorização no servidor; trabalhar em increments pequenos com testes executados e resultados reais reportados; atualizar esta documentação e o registo de decisões quando o comportamento mudar; nunca afirmar teste passado sem o ter corrido.
