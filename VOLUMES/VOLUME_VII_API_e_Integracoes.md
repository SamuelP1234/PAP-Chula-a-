# VOLUME VII — API e Integrações

## 1. Convenções

Base `/api/v1`. JSON UTF-8. Auth `Authorization: Bearer <access>` (curto) + refresh httpOnly cookie no mobile via secure storage trocado por endpoint `/auth/refresh` (a validar no spike de segurança; nunca refresh em texto claro persistente simples). Erro único:

```json
{ "code": "SEATS_UNAVAILABLE", "message": "Já não há lugares neste troço.", "requestId": "req_…", "details": {} }
```

Paginação `?limit=1..50&cursor=…` → `{data, nextCursor}`. Filtros validados no servidor (Zod/class-validator) — a UI nunca é a autoridade. Idempotência (`Idempotency-Key`) obrigatória em: aceitar reserva, declarar/confirmar pagamento, reportar alerta. OpenAPI gerada pelo NestJS é a referência executável; este volume fixa intenção/contratos.

Códigos: `200/201` ok, `400` validação, `401` sessão, `403` permissão, `404` inexistente/oculto, `409` conflito (lotação/estado/versão), `429` rate-limit, `502/503` fornecedor em baixo (com cache quando aplicável).

## 2. Endpoints por módulo

### Auth/Users (RF-AUT)
| Método/Rota | Auth | Efeito |
|---|---|---|
| `POST /auth/register` · `POST /auth/login` · `POST /auth/refresh` · `POST /auth/logout` | público/sessão | Cria conta/sessão; login rate-limited |
| `POST /auth/forgot-password` · `POST /auth/reset-password` · `POST /auth/verify-email/resend` | público | Tokens 1 uso/expiração; resposta anti-enumeração |
| `GET/PATCH /users/me` · `POST /users/me/photo` | próprio | Perfil; foto validada |
| `PATCH /users/me/password` · `GET/DELETE /users/me/sessions/:id` | próprio | Troca/revoga sessões |
| `GET /users/me/export` · `DELETE /users/me` (confirmação) | próprio | RF-GEN-005 |
| `PATCH /users/me/notification-prefs` · `POST /users/me/push-tokens` | próprio | Preferências/tokens |

### Vehicles/Refuelling/Expenses/Maintenance (RF-GAR/REF)
`GET/POST /vehicles` · `GET/PATCH/DELETE /vehicles/:id` · `POST /vehicles/:id/main` · `POST /vehicles/:id/activate`
`GET/POST /vehicles/:id/refuellings` · `PATCH /refuellings/:id` (correção auditada)
`GET/POST /vehicles/:id/expenses` · `GET/POST /vehicles/:id/maintenance` · `GET/POST /vehicles/:id/documents`
`GET /vehicles/:id/consumption?from&to`

### Rides/Costs/Payments (RF-RID/CST/PAG)
| Método/Rota | Notas |
|---|---|
| `GET /rides?origin&destination&date&seats&cursor` | Só públicas futuras; lugares = troço aplicável |
| `POST /rides` | Cria com stops; `distanceSource` por troço |
| `GET /rides/:id` | Oculta recolha exata a não aceites |
| `PATCH /rides/:id` · `POST /rides/:id/cancel` | Condutor; motivo no cancel; nova versão custo |
| `POST /rides/:id/bookings/requests` | Passenger, idempotente |
| `POST /bookings/:id/accept` · `POST /bookings/:id/reject` · `POST /bookings/:id/cancel` | Aceitar = transação RN-RID-02 |
| `GET /rides/:id/bookings` | Condutor/participantes; minimizado |
| `POST /rides/:id/cost-estimate/preview` | Prévia sem persistir (método/km/preço) |
| `GET /rides/:id/costs` · `GET /bookings/:id/costs` | Versões/quotas do chamador |
| `POST /payments` (declarar) · `POST /payments/:id/confirm` · `POST /payments/:id/partial` · `POST /payments/:id/reject` · `POST /payments/:id/correct` | RN-PAG; sem dados bancários |
| `GET /bookings/:id/balance` · `GET /rides/:id/payments/summary.pdf` | Saldos/PDF só participantes |

**Exemplo aceitar (respostas):** `200 {status:ACCEPTED, costShareEur:9.33, costVersion:2}` · `409 {code:SEATS_UNAVAILABLE}` · `403 {code:FORBIDDEN}`.

### Fuel/Mapa (RF-FUEL)
`GET /fuel-stations?lat&lng|q&radiusKm&fuel&brand&sort&cursor` · `GET /fuel-stations/:id` · `GET /fuel-stations/:id/prices?fuel`
Resposta inclui por preço: `{fuelType, pricePerLitre, currency, source, fetchedAt, ageMinutes, freshness: current|stale|unknown|demo}`.
`POST/DELETE /favorites` · `GET/POST/DELETE /price-alerts` (SHOULD) · `GET /routes/stations?from&to&maxDetourKm` (COULD, 503 explicado sem routing).

### RoadWatch (RF-RDW)
`GET /road-events?lat&lng|bbox&type&status=ACTIVE&cursor` · `POST /road-events` · `GET /road-events/:id`
`POST /road-events/:id/feedback {kind: confirm|resolve}` · `POST /reports {targetKind,targetId,reason}`.
Autor nunca em respostas públicas. Duplicado provável devolve `409 {code:PossibleDuplicate, existingId}`.

### Dashboard/Notifications/Admin
`GET /dashboard/summary?month` · `GET /dashboard/recommendations`
`GET /notifications?unread` · `POST /notifications/:id/read`
`GET /admin/users?q` (mascarado) · `GET /admin/users/:id/operational` · `POST /admin/users/:id/suspend|reactivate` (ADMIN, motivo)
`GET /admin/reports` · `POST /admin/reports/:id/resolve` · `GET /admin/road-events?flagged`
`GET /admin/stats` · `GET /admin/audit-logs` (ADMIN) · `PATCH /admin/users/:id/role` (ADMIN)

## 3. Contratos de integração (adaptadores)

| Adaptador | Entrada interna | Saída interna | Timeout/cache | Falha ⇒ comportamento |
|---|---|---|---|---|
| `RoutingProvider` | pontos, modo | distância/tempo por troço, geometria opcional | 8 s; cache por par arredondado 1 h* | Distância declarada do utilizador rotulada; sem tempo inventado |
| `GeocodingProvider` | texto/zona | ponto+label | 5 s; cache 24 h* | Pesquisa manual/localidade |
| `FuelPriceSource[PT]` | bbox/país | estações+preços com fetchedAt | job 15 min* | Cache datada ou indisponível; DEMO separado |
| `PushProvider` | token, título-chave, deep-link | aceite/erro token | 10 s | Inbox continua; token inválido desativado |
| `EmailProvider` | template+variáveis não secretas | aceite | 10 s | Reenvio manual em verificação/reset |
| `PdfGenerator` | resumo viagem validado | PDF binário | servidor | Erro 500 sem PDF parcial; nada em disco público |

\* valores operacionais configuráveis v1.0. Cada fornecedor só entra após ficha no Volume XIII: finalidade, dados, licença, custo/quota documentados (sem preços presumidos), disponibilidade e alternativa. Investigação DGEG é tarefa `FUEL-001` com critérios de saída (fonte oficial consultada, formato/licença/frequência registados, decisão adapter vs DEMO).

## 4. Segurança de API

Rate-limit por IP+conta em auth/reportes/pagamentos; CORS restrito à origem admin; headers seguros; body limit; upload foto/PDF com validação de tipo/tamanho e armazenamento não público; logs sem corpo de pedidos sensíveis; respostas `Cache-Control: private, no-store` em dados pessoais.
