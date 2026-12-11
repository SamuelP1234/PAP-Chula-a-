# VOLUME XI — Administração e Operação

## 1. Painel admin (app separada)

Área web React+Vite, login próprio e RBAC no servidor (`ADMIN`/`SUPORTE`, DEC-024). Ecrãs: pesquisa mascarada → detalhe operacional → reportes/moderação (inclui RoadWatch denunciados) → estatísticas agregadas → auditoria (só ADMIN). Sem acesso a mensagens (não existem no MVP), contactos, recolhas exatas ou detalhe financeiro.

## 2. Fluxos operacionais

| Fluxo | Quem | Passos | Registo |
|---|---|---|---|
| Suspender conta | ADMIN | Pesquisar mascarado → motivo obrigatório → confirmar | Sessões revogadas; `AUDIT_LOGS`; notificação in-app/e-mail ao utilizador |
| Reativar | ADMIN | Motivo → reativar | Auditoria |
| Moderar alerta | SUPORTE/ADMIN | Ver alerta+denúncias → manter/remover com motivo | Estado `REMOVED`/mantido; feedback ao autor genérico |
| Resolver denúncia | SUPORTE/ADMIN | Ler contexto mínimo → decidir | `REPORTS` fechado com motivo |
| Estatísticas | ADMIN (leitura SUPORTE se aprovado) | Agregados com células <5 agrupadas | Sem consultas identificáveis |
| Suporte ao utilizador | SUPORTE | Ajudar por estado/IDs mascarados, pedir ao utilizador que confirme dados no ecrã dele | Sem pedir passwords/códigos/cartões — nunca |

## 3. Operação técnica mínima

- **Ambientes:** local (Docker), staging demo e prod apenas se hosting aprovado; segredos por ambiente, BDs separadas.
- **Healthcheck:** `/health` (API+BD) sem detalhes internos; disponibilidade de adaptadores exposta só em detalhe admin.
- **Rotinas:** expiração de pedidos/RoadWatch/token, lembretes, ingestão de preços (job idempotente), purga de sessões/tokens expirados.
- **Backups:** agendados + manual antes de demo; restore testado (TC-OPS-01). Backup contém PII ⇒ encriptar em repouso e restringir acesso.
- **Logs/monitorização:** logs estruturados com `requestId`; alertas simples (disco, falhas 5xx sustentadas, job de preços falhado). Nenhum SaaS de tracking com PII sem decisão registada.

## 4. Runbooks

| Incidente | Ação imediata | Comunicação |
|---|---|---|
| Fonte de preços em baixo | Manter cache datada; verificar job/chaves; se prolongado, UI «indisponível» (nunca inventar) | Registo interno; nota na demo |
| Routing/geocode em baixo | Distância declarada rotulada; viagens antigas inalteradas | Utilizadores afetados via banner in-app |
| Push falha | Inbox mantém; desativar tokens inválidos; verificar provedor/permissões | Sem perda de eventos críticos (aceites usam inbox) |
| Suspeita de conta comprometida | Revogar sessões/família; exigir reset; preservar logs | Utilizador + orientador conforme gravidade |
| Restore necessário | Parar escritas, restore para BD nova, smoke, trocar env, registar | Utilizadores: janela de manutenção |
| Alerta RoadWatch perigoso/errado em massa | Remoção em lote por moderador com motivo; rever TTL/tipo | Auditoria; sem exposição do autor |

## 5. Libertação para demonstração

Checklist: seed DEMO conferido, contas de teste criadas, backups verificados, TC críticos reexecutados no staging, guião offline preparado (Vol. XII), segredos fora do bundle, versão da app/BD anotada para o relatório.
