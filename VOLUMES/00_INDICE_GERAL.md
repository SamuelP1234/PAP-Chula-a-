# Chula Aí — Documentação Integral (Índice Geral)

| Campo | Valor |
|---|---|
| Projeto | Chula Aí — aplicação móvel de apoio ao condutor e boleias partilhadas |
| Contexto | PAP, Técnico de Gestão e Programação de Sistemas Informáticos, Escola Profissional de Vila do Conde, 2026/2027 |
| Orientador | Por indicar [PENDENTE — rever baseline quando nomeado] |
| Versão | **1.0 — baseline ETAPA C/D** (11/12/2026) |
| Estado | Especificação para implementação. Inclui decisões delegadas DEC-015…DEC-030. Não contém resultados de testes, inquéritos ou validações externas ainda não executadas. |
| Idioma | PT-PT (AO90) |

## Como ler

1. Começar pelo **Volume I** (visão/âmbito) e pelo **Volume II** (`RF-`, prioridade MoSCoW).
2. Programadores: ler **Volumes III, V, VI, VII, VIII** e a tarefa do **Volume IX** antes de tocar no código.
3. Cada requisito liga a regra (`RN`), ecrã (`SCR`), endpoint, tabela e teste (`TC`). IDs-fonte A–H/I do PDF original são preservados como aliases.
4. `CONFIRMADO` = decisão registada em `02_Registo_de_Decisoes.md`. `PROPOSTA` = recomendação por validar (spikes). `FUTURO` = documentado, não implementado no MVP/PAP.

## Mapa de volumes

| Volume | Ficheiro | Conteúdo |
|---|---|---|
| I | `VOLUME_I_Visao_Objetivos_Ambito.md` | Conceito, objetivos, público, âmbito MVP/versão PAP/futuro, personas, restrições (DEC-028) |
| II | `VOLUME_II_Requisitos.md` | Catálogo RF completo, fichas detalhadas Tier A/B, RNF, MoSCoW, critérios de aceitação |
| III | `VOLUME_III_Regras_e_Fluxos.md` | Regras RN, fórmulas com exemplos, máquinas de estado, fluxos Mermaid |
| IV | `VOLUME_IV_UX_UI.md` | Navegação, design system, ecrãs SCR, acessibilidade, estados |
| V | `VOLUME_V_Arquitetura.md` | Monorepo, módulos, adaptadores, infra, instruções para programador/IA |
| VI | `VOLUME_VI_Base_de_Dados.md` | ERD, tabelas, restrições, PostGIS, transações, retenção |
| VII | `VOLUME_VII_API_e_Integracoes.md` | Convenções REST, endpoints por módulo, contratos externos, exemplos |
| VIII | `VOLUME_VIII_Seguranca_Privacidade_RGPD.md` | Ameaças, controlos, matriz RBAC, inventário de dados, direitos |
| IX | `VOLUME_IX_Roadmap_Tarefas.md` | Fases 0–14, dependências, caminho crítico, catálogo de tarefas/subtarefas, DoD |
| X | `VOLUME_X_Testes_Qualidade.md` | Estratégia, casos TC, gates, defeitos, evidências |
| XI | `VOLUME_XI_Administracao_e_Operacao.md` | Admin web, suporte/moderacão, operação, runbooks |
| XII | `VOLUME_XII_Documentacao_PAP_e_Entrega.md` | Estrutura do relatório, evidências a recolher, manual, demo/defesa |
| XIII | `VOLUME_XIII_Futuro_e_Pendencias.md` | Social/chat/avaliações/subscrições/pagamentos reais, pendências residuais, mudança |

## MVP em uma página (DEC-028)

Contas PT/EN seguras · MyGarage completo (próprio/emprestado, abastecimentos/consumo, despesas, manutenção/documentos PT) · Mapa com FuelFinder (adaptador oficial ou DEMO rotulado, fonte/data/cache) · CarPool **público** (criar/pesquisar/reservar/aceitar/cancelar sem sobre-lotação) · custos proporcionais por troços + pagamentos registados fora da app (declara→confirma, parciais, PDF) · DriveSmart essencial · **RoadWatch MVP-lite** (reportar/confirmar/resolver/expirar/moderar) · notificações essenciais · admin mínimo com mascaramento · histórico/exportação · testes dos fluxos críticos.

**Fora do MVP:** amigos/grupos/votação/chat/avaliações/recorrências (FUTURO, DEC-026), pagamentos reais, navegação completa, GPS contínuo, OBD, CO₂, lojas.

## Convenções

- Prioridade: **MUST** (MVP), **SHOULD** (versão PAP completa), **COULD** (se tempo), **FUTURO/WON'T** nesta entrega.
- Dinheiro: EUR no MVP, `amount_cents` inteiro no servidor, moeda por registo (`currency`).
- Distância: km e coordenadas WGS84; precisão de recolha só para aceites (Volume VIII).
- Datas: ISO 8601 UTC no servidor; apresentação local PT/EN.
- Nenhum preço de serviço externo é afirmado sem fonte; custos/quotas entram só após spike documentado (Volume VII).
