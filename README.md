# Chula Aí — Documentação Integral da PAP

**Projeto:** Chula Aí
**Contexto:** Prova de Aptidão Profissional (PAP) — Técnico de Gestão e Programação de Sistemas Informáticos
**Escola:** Escola Profissional de Vila do Conde
**Ano letivo:** 2026/2027
**Orientador:** Por indicar [PENDENTE]
**Data do relatório final:** não definida [decisão do utilizador em 14/12/2026 — DEC-045; a 1.ª apresentação mantém-se a 15/02/2027, DEC-034]
**Idioma da documentação:** Português de Portugal, Acordo Ortográfico de 1990

> **Âmbito deste trabalho:** documentação técnica e funcional (Etapas A–D) e, desde 11/12/2026, implementação incremental do MVP (monorepo pnpm em `apps/`, `packages/`, `infra/`). Código e resultados de testes só são declarados com execução real registada.
> Todas as afirmações estão classificadas como **CONFIRMADO**, **PROPOSTA**, **PENDENTE**, **FUTURO** ou **FORA DO ÂMBITO**, conforme a fonte.
> Propostas não são decisões aprovadas.

---

## Índice

| Ficheiro | Conteúdo | Estado |
|---|---|---|
| `README.md` | Índice, regras de leitura e estado do trabalho | Vivo |
| `01_ETAPA_A_Analise_e_Entendimento.md` | Síntese de entendimento, decisões, propostas e contradições (ETAPA A) | Aguardando validação |
| `02_Registo_de_Decisoes.md` | Registo formal de decisões e propostas | Vivo — atualizar a cada aprovação |
| `03_Entrevista_ETAPA_B_Perguntas_Pendentes.md` | Perguntas agrupadas por prioridade, alternativas, recomendação e consequências | Aguardando respostas do Lote 1 |
| `04_Matriz_de_Rastreabilidade_Inicial.md` | Correspondência MS A–H/I ↔ módulos do Prompt Mestre | Inicial |
| `05_Contradicoes_e_Lacunas.md` | Contradições, lacunas e impacto de cada uma | Inicial |
| `VOLUMES/00_INDICE_GERAL.md` … `VOLUME_XIII_…` | Documentação integral v1.0 (Volumes I–XIII): requisitos, regras, UX, arquitetura, BD, API, segurança/RGPD, roadmap de tarefas, testes, admin/operação, PAP e futuro | Baseline ETAPA C/D aprovada por delegação (DEC-015…030) |
| `06_FASE0_Investigacao_FONTES_E_SPIKES.md` | Fase 0: probes DGEG reais, termos oficiais, MapLibre/Expo, ORS, Prisma/PostGIS, ambiente local | PLA-007/008 concluídas; PLA-009/010 aguardam ambiente (DEC-031…033) |
| `spikes/dgeg/` | Spike executado do parser DGEG (5 testes Node, todos verdes em 11/12/2026) | Base do adaptador FUEL-001 |
| `spikes/postgis/` | Spike PLA-010 executado (PostGIS + concorrência: 5 PASS em 11/12/2026) | Valida RN-RID-02 em SQL |
| `spikes/maplibre-app/` | Spike PLA-009: Expo SDK 58 + MapLibre RN 11.5.2 (tsc/Pods OK; build iOS bloqueado por Expo×Xcode 26.3) | Ver `06_…` §7.2 / DEC-035 |

## Fontes utilizadas na ETAPA A

- **[PM]** Prompt Mestre fornecido pelo utilizador nesta conversa — secções indicadas como «PM §x».
- **[MS]** PDF «Chula Aí | Project Master Specification — PAP 2026/2027», 7 páginas, fornecido pelo utilizador — secções/páginas indicadas como «MS §x».

Nenhuma fonte externa, API, preço, prazo institucional ou resultado foi presumido nesta etapa.

## Estado atual do processo (PM §18)

- [x] **ETAPA A — Análise:** leitura integral, decisões confirmadas identificadas, propostas separadas, dúvidas e contradições levantadas, entendimento sintetizado.
- [x] **ETAPA B — Entrevista:** Lote 1 concluído — 6 respostas do utilizador (DEC-015…020) + ENT-104/108/109/110 e sub-decisões resolvidas por delegação expressa em 11/12/2026 (DEC-021…030).
- [x] **ETAPA C — Validação (baseline v1.0):** MVP faseado com RoadWatch MVP-lite e sem camada social (DEC-028); estrutura de 13 volumes aprovada por delegação, sujeita a revisão do orientador quando indicado.
- [x] **ETAPA D — Produção:** Volumes I–XIII em `VOLUMES/` (requisitos, regras com exemplos, UX, arquitetura, BD, API, segurança/RGPD, roadmap, testes, operação, PAP, futuro).
- [~] **ETAPA E — Revisão:** revisão interna de consistência feita nesta entrega; revisão com orientador continua PENDENTE (PLA-002).
- [~] **Implementação INF/S1/S2/FUEL/CarPool:** monorepo, Docker (PostGIS+Mailpit), backend NestJS+Prisma com auth completa (S1), garagem/consumo (S2), FuelFinder DGEG (FUEL-001…003: sync real com 409 estações/600 preços em 11/12/2026) e CarPool (S3/S4: viagens, reservas transacionais `FOR UPDATE` com prova de concorrência real, quotas por troço versionadas, pagamentos declara→confirma/parcial com eventos auditados e idempotência) implementados e validados (testes e2e sobre PostgreSQL local + unitários; DEC-036…041). Ul móvel/web de todas as fatias exportados com sucesso. iOS completo bloqueado por Expo×Xcode 26.3 (DEC-035); Android sem SDK na máquina.
- [~] **S5 + notificações:** RoadWatch MVP-lite (TTL por tipo, duplicado <100 m, resolução por autor/3 distintos), admin mínimo auditado (SUPORTE mascarado, ADMIN suspende/stats/auditoria), dashboard DriveSmart mínimo explicável, inbox de notificações com preferências e registo de push (DEC-041). Validação: 30 testes e2e + unitários, builds web/admin/mobile verdes em 11/12/2026.
- [~] **S6 Extras:** favoritos (posto/viagem), alertas de preço com throttle avaliados em cada sync, PDF de resumo da viagem gerado no servidor, exportação JSON de dados e eliminação anonimizada de conta (DEC-042), lembrete de pagamento 1×/24h e linha do tempo do utilizador — todos validados por e2e.
- [~] **S7 Fecho funcional:** despacho de e-mail/push nas notificações, jobs em-processo (sync DGEG + expiração RoadWatch), upload de fotos validado, adaptador ORS completo **pronto a ligar** (503 explicado sem chave), GPS web + direções externas, script de backup e runbook (`08_OPERACAO_E_RUNBOOK.md`), lint verde e repositório Git local inicializado (DEC-043).
- **Próximo:** mapa/routing quando houver chave ORS, build nativo iOS/Android (bloqueios DEC-035/ambiente) e validações externas pendentes (PLA-002 orientador; e-mail DGEG FUEL-001.0).

**Não avançar para a ETAPA D sem validar as ETAPAS B e C**, salvo instrução expressa em contrário.
