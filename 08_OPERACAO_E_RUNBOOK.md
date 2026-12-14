# 08 — Operação e Runbook (INF-010 / ADM-007 mínimo)

Documento vivo de operação local e de demonstração. Não é aconselhamento jurídico nem substitui validação do orientador.

## 1. Arranque local

Pré-requisitos: Node >=22, pnpm via Corepack, Docker Desktop.

```bash
export PATH="$HOME/.local/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
pnpm db:up          # PostGIS em :55432 (amd64 emulado em Apple Silicon) + Mailpit :1025/:8025
pnpm db:deploy      # aplica migrações Prisma em BD vazia
pnpm db:seed        # utilizador DEMO + 2 postos DEMO rotulados
pnpm dev            # API em http://localhost:3000/api/v1 (docs: /api/docs)
pnpm dev:mobile     # Expo (web em http://localhost:8081)
pnpm dev:admin      # painel em http://localhost:5173
```

Sem Docker: `pnpm db:up` falha de forma explícita; nada no backend funciona sem PostgreSQL.

## 2. Variáveis de ambiente relevantes

| Variável | Omisso | Efeito |
|---|---|---|
| `DATABASE_URL` | obrigatório | PostgreSQL |
| `JWT_ACCESS_SECRET` | obrigatório (>=32) | Segredo dos access tokens; **nunca versionar** |
| `SMTP_HOST`/`SMTP_PORT` | Mailpit local | E-mails de auth e de eventos; sem host, o envio é registado em warn e a ação principal não falha |
| `EXPO_PUSH_BASE_URL` | `https://exp.host/~/api/v2/push/send` | Envio push best-effort para tokens Expo registados |
| `FUEL_SYNC_INTERVAL_MINUTES` | `60` | Job DGEG em-processo (ignorado em `NODE_ENV=test`); `0` desliga. Em produção partilhada preferir cron externo de 1 instância |
| `FUEL_SYNC_MAX_PAGES`/`FUEL_SYNC_PAGE_SIZE` | `3`/`50` | Teto de pedidos por sync (respeito pela fonte sem SLA) |
| `DGEG_BASE_URL` | oficial | Base do adaptador de preços |
| `ORS_API_KEY` | vazio | **Chave OpenRouteService (pendente do utilizador).** Sem chave: routing/geocoding devolvem 503 explicado e viagens usam distâncias declaradas |
| `UPLOADS_DIR` | `uploads` | Pasta de fotos (perfil/veículo), fora do git |

## 3. Backup e restore (INF-010)

```bash
./scripts/backup-db.sh                    # cria backups/chula-<data>.sql
./scripts/backup-db.sh --restore backups/chula-<data>.sql   # destrutivo: repõe a BD local
```

Alternativa Prisma em BD descartável: `pnpm --filter @chula/backend exec prisma migrate reset --force` + `pnpm db:seed` (apaga tudo; só para desenvolvimento).

## 4. Jobs e expirações

- **Sync DGEG:** em-processo a cada `FUEL_SYNC_INTERVAL_MINUTES` (arranque +15s) ou manual `pnpm --filter @chula/backend fuel:sync`. Idempotente; avalia alertas de preço no fim.
- **Expiração RoadWatch:** varredura de 5 min em-processo + materialização preguiçosa nas leituras.
- **Emails de verificação/reset:** SMTP (Mailpit em local, UI em http://localhost:8025).

## 5. Checklist para a demo de 15/02/2027

1. Confirmar Docker aberto e `pnpm db:up` saudável (`pnpm dev` → `/health` = ok).
2. `pnpm db:deploy && pnpm db:seed`; correr `pnpm fuel:sync` para ter preços reais do dia.
3. Se a demo for em telemóvel físico: API acessível na rede local (IP da máquina, não `localhost`) — ajustar `EXPO_PUBLIC_API_URL` no arranque Expo.
4. Alternativa segura: demo em browser (export web Expo + admin) e vídeo de contingência gravado.
5. Contas de teste (seed): utilizador demo `user1@teste.pt / user123` e admin `admin1@teste.pt / admin123` (papel ADMIN no painel) — palavras-passe fracas só para demo local; remover/rodar antes de qualquer acesso público. Criar contas novas pelos fluxos normais para mostrar registo→verificação (Mailpit).
6. Não mostrar: `.env`, segredos, nem a pasta de uploads.

## 6. Problemas frequentes

| Sintoma | Causa provável | Ação |
|---|---|---|
| Porta 55432 ocupada | Outro PostgreSQL/contentor spike antigo | `docker ps` e parar o contentor antigo |
| `JWT_ACCESS_SECRET` inválido | `.env` sem segredo >=32 | Gerar novo segredo local no `.env` |
| Build iOS falha em `expo-modules-jsi` | Expo SDK 58 × Xcode 26.3 (DEC-035) | Usar web/Android; rever quando upstream alinhar |
| Routing 503 | `ORS_API_KEY` em falta (esperado) | Viagens com distância declarada; ligar chave quando existir |
| E-mails não chegam | SMTP_HOST/Mailpit parados | Subir Mailpit (compose) e ver UI :8025 |
