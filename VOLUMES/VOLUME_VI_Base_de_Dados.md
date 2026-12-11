# VOLUME VI — Base de Dados e Modelo de Informação

## 1. Princípios

PostgreSQL 16+* com PostGIS (*alvo de spike). Normalização 3FN pragmática; dinheiro `BIGINT` cêntimos + `currency CHAR(3)`; tempos `TIMESTAMPTZ`; geo `GEOGRAPHY(Point,4326)`; historico por eventos/versões onde há dinheiro ou estado (pagamentos, custos, cancelamentos, auditoria). Eliminações operacionais preferem estado/anonimização à remoção física (matriz Vol. VIII).

```mermaid
erDiagram
  USERS ||--o{ USER_PROFILES : tem
  USERS ||--o{ USER_SESSIONS : autentica
  USERS ||--o{ VEHICLES : possui
  VEHICLES ||--o{ REFUELLINGS : abastece
  VEHICLES ||--o{ EXPENSES : despesa
  VEHICLES ||--o{ MAINTENANCE_RECORDS : mantem
  USERS ||--o{ RIDES : conduz
  RIDES ||--o{ RIDE_STOPS : passa
  RIDES ||--o{ BOOKINGS : recebe
  BOOKINGS ||--|| COST_SHARES : quota
  RIDES ||--o{ COST_ESTIMATES : versoes
  BOOKINGS ||--o{ PAYMENTS : declara
  PAYMENTS ||--o{ PAYMENT_EVENTS : historico
  FUEL_STATIONS ||--o{ FUEL_PRICES : precos
  USERS ||--o{ ROAD_EVENTS : reporta
  ROAD_EVENTS ||--o{ ROAD_EVENT_FEEDBACK : feedback
  USERS ||--o{ NOTIFICATIONS : recebe
  USERS ||--o{ FAVORITES : guarda
```

## 2. Tabelas principais (MVP)

Legenda restrições: PK/FK/UNIQUE/CHK; «Del.» = comportamento ao apagar pai.

| Tabela | Campos essenciais | Restrições/índices | Dados pessoais/retenção |
|---|---|---|---|
| `USERS` | id, email(lower uniq), password_hash, role(`USER/ADMIN/SUPORTE`), status, email_verified_at, country_code, created/updated, deleted_at | uniq email; idx status | Alto; apagar=anonimizar (Vol. VIII) |
| `USER_PROFILES` | user_id FK, display_name, photo_path, locale, theme, timezone | 1:1 uniq | Nome/foto; apagar com conta |
| `USER_SESSIONS` | user_id, refresh_hash, family_id, device_label, expires/revoked_at | idx family/user; refresh rotativo | Sessão; purgar expiradas/revogadas |
| `EMAIL_TOKENS` | user_id, kind, token_hash, expires, used_at | idx token_hash; 1 uso | Curta duração; purgar |
| `PUSH_TOKENS` | user_id, token uniq, platform, active | uniq token | Dispositivo; desativar inválido |
| `VEHICLES` | owner_id, kind(`own/borrowed`), is_temporary, type, brand, model, version, year, fuel_type, displacement_cc, plate_masked, odometer_km, consumption_l100_declared, photo_path, category(`daily/leisure/other`), is_main, is_active, country_code | CHK year/consumo>0; idx owner | Matrícula sensível; mascarar fora do dono |
| `REFUELLINGS` | vehicle_id, occurred_at, station_text/fuel_station_id, fuel_type, total_cents, price_per_litre_eur, litres, odometer_km, is_full_tank, source_of_price | CHK >0; idx vehicle/date | Baixo-médio |
| `EXPENSES` | vehicle_id, category, amount_cents, occurred_at, odometer_km, note | idx vehicle/date/cat | Baixo |
| `MAINTENANCE_RECORDS` | vehicle_id, kind, title, amount_cents, occurred_at, odometer_km, next_date, next_km | idx por alvo | Baixo |
| `VEHICLE_DOCUMENTS` | vehicle_id, type(`IPO/IUC/INSURANCE/OTHER`), issuer_text, due_date, alert_days | idx due_date | Documentos; datas não verificadas |
| `RIDES` | driver_id, vehicle_id, status, departs_at, seats_total, driver_included, currency, notes_public | CHK seats∈[1,9]; idx status/departs (GIST via stops) | Condutor; público sem contactos |
| `RIDE_STOPS` | ride_id, seq, kind(`origin/stop/destination`), label, location GEOGRAPHY, arrival/departure, distance_from_prev_km, distance_source(`routing/declared`) | uniq ride+seq; GIST location | Localidades públicas; exata restrita |
| `BOOKINGS` | ride_id, passenger_id, board_stop_id, alight_stop_id, seats, status, requested/answered/expires_at | uniq ativo por passageiro+viagem (parcial); idx status | Alto (recolha); anonimizar pós-retenção |
| `RIDE_CANCELLATIONS` | ride/booking_id, actor_id, reason_category, reason_text, created_at | append-only | Auditoria |
| `COST_ESTIMATES` | ride_id, version, method, total_cents, fuel_cents, tolls_cents, assumptions_json, created_by/at | uniq ride+version | Financeiro partilha |
| `COST_SHARES` | estimate_id, booking_id/driver_id, distance_km, amount_cents | uniq por estimativa+participante | Financeiro |
| `PAYMENTS` | booking_id, payer_id, method, amount_cents, declared_at, currency | idx booking/status derivado | Financeiro; sem dados bancários |
| `PAYMENT_EVENTS` | payment_id, actor_id, kind(`declared/confirmed/partial/rejected/corrected/cancelled`), amount_cents, reason, created_at | append-only; idx payment | Auditoria financeira |
| `FUEL_STATIONS` | external_id+source uniq, brand, name, address, location, country_code | GIST location; uniq fonte | Operacional público |
| `FUEL_PRICES` | station_id, fuel_type, price_eur_per_l, source, fetched_at, is_demo | idx station/fuel/fetched | Público/DEMO; histórico por TTL |
| `FAVORITES` | user_id, target_kind(`station/ride`), target_id | uniq user+alvo | Baixo |
| `PRICE_ALERTS` | user_id, station/fuel, threshold, active | uniq user+alvo | Baixo (SHOULD) |
| `ROAD_EVENTS` | reporter_id (não público), type, location, description, status, expires_at, confirm_count, resolve_count | GIST location; idx status/expires | Autor minimizado; precisão operacional |
| `ROAD_EVENT_FEEDBACK` | event_id, user_id, kind(`confirm/resolve`), created_at | uniq evento+user+kind | Baixo |
| `REPORTS` | reporter_id, target_kind/id, reason, status, handled_by/at | idx status | Moderação; auditoria |
| `NOTIFICATIONS` | user_id, kind, title/body keys, entity_kind/id, read_at, created_at | idx user/read | Conteúdo mínimo; sem segredo |
| `NOTIFICATION_PREFS` | user_id, category, push_enabled/email_enabled | uniq user+cat | Preferências |
| `SUPPORT_TICKETS` | requester_id, subject, body, status, assignee_admin_id | idx status | Minimizar PII; COULD |
| `ADMIN_AUDIT_LOGS` | admin_id, action, target_kind/id, reason, meta_redacted_json, created_at | append-only; idx actor/target | Segurança; retenção longa |
| `IDEMPOTENCY_KEYS` | actor_id, key, endpoint, response_code/body_hash, created_at | uniq actor+endpoint+key | Curta duração |

Tabelas **fora do MVP** (reservadas no Volume XIII, sem criar já): `FRIENDSHIPS`, `GROUPS`, `GROUP_MEMBERS`, `GROUP_INVITATIONS`, `GROUP_MESSAGES`, `GROUP_POLLS/VOTES`, `REVIEWS`, `SUBSCRIPTIONS/PLANS`.

## 3. Integridade, transações e índices críticos

- **Aceitar reserva:** transação com `SELECT … FROM RIDES WHERE id=$1 FOR UPDATE`, cálculo de ocupação por troço (`SUM(seats)` de aceites sobrepostos), insert/update; em falha, rollback completo.
- **Dinheiro:** nunca `FLOAT`; saldos derivados de eventos com soma transacional; quotas somam o total da versão (± arredondamento RN-CST-06).
- **Odómetro:** trigger ou CHECK aplicacional com correção auditada (RN-GAR-04); preferir validação transacional no serviço para gerar mensagem útil.
- **Busca geográfica:** GIST em estações/paragens/alertas; raio em metros via `ST_DWithin`; paginação por distância só com desempate estável (id).
- **UUIDs** em PKs públicas; `created_at/updated_at` em todas; soft-state em vez de DELETE físico onde houver histórico.

## 4. Migrações, seeds e retrocompatibilidade

Migrações Prisma versionadas, sem edição destrutiva sem nota de migração e aprovação. Seeds: utilizadores de teste, estações **DEMO** com `is_demo=true` e marca `DEMO` na API/UI, viagens de demonstração claramente marcadas. Dados de demonstração nunca partilham tabelas com preços reais sem flag de origem.
