# VOLUME XIII — Evolução Futura, Decisões Pendentes e Instruções ao Programador

## 1. Futuro documentado (sem implementação nesta PAP)

| Área | Valor | Pré-condições de entrada | Por que ficou fora |
|---|---|---|---|
| Amigos (RF-SOC-001): procurar, convites, aceitar/remover | Viagens privadas e confiança | Governação de convites/expiração; privacidade de descoberta | DEC-018/026: núcleo público primeiro |
| Grupos (RF-GRP-001): criar, membros, papéis, sair/transferir criador, histórico | Organização de viagens recorrentes entre conhecidos | Resp. criador/membros; convites expirados; saídas com aceites futuros | idem |
| Votação (RF-VOT-001): proposta, prazo, 1 voto, alterar até fecho, decisão registada; resultado indicativo | Escolher percurso/hora por consenso | Quem confirma e em que prazo; quórum | idem |
| Chat (RF-MSG-001): por viagem aceites ou grupo; moderação/retenção/admin sem acesso por omissão | Coordenação de recolhas | Tempo-real vs polling, abuso, retenção, RGPD | Maior risco operacional do social |
| Avaliações (RF-REV-001): só participantes pós-viagem, texto+nota, moderação | Confiança reputacional | Anti-retaliação, anonimato, disputas | Sem camada de confiança estável |
| Recorrências (RF-RID-020): modelo repetitivo sem duplicar, edição/cancelamento por série/ocorrência | Pendularidade | Exceções, lugares por ocorrência | Complexidade de calendário |
| Subscrições (RF-SUB-001): planos/limites de garagem, permissões por plano | Monetização futura | Preços/limites aprovados, pagamentos reais legais | DEC-013: só arquitetura preparada |
| Pagamentos reais (RF-PAYREAL-001) | Cobrança na app | PSP licenciado, KYC, fiscalidade, reembolsos — estudo jurídico próprio | Fora de âmbito (DEC-004) |
| RoadWatch avançado: alertas em rota/proximidade push, fotos, integração oficial validada | Utilidade em viagem | Condução segura, anti-abuso, fonte oficial | MVP-lite primeiro (DEC-025) |
| Multi-país completo: adaptador de preços/documentos/unidades por país | Expansão europeia | Fonte legal por país, regras locais | MVP funcional PT (DEC-022/030) |
| Gamificação DriveSmart (RF-DS-006) | Envolvimento | Regras anti-manipulação | Sem valor nuclear |

Nunca anunciar Waze/integrações oficiais sem validação documental; RoadWatch não substitui sinalização nem autoridades.

## 2. Decisões pendentes residuais (não bloqueiam começar S1)

| ID | Pendência | Dono/ação | Bloqueia |
|---|---|---|---|
| PEND-01 | Orientador, calendário, formato/critérios de entrega da escola | Utilizador/orientador | Datas e relatório final |
| PEND-02 | Spikes: Expo/MapLibre, Nest/Prisma/PostGIS, routing/fonte PT, push/e-mail | Programador (PLA-007…010) | Escolha final de fornecedor/versões |
| PEND-03 | Hosting de demo e custos reais (só após cotações/fontes) | Programador | Staging público |
| PEND-04 | Validação jurídica: retenção (Vol. VIII), elegibilidade/idade, textos legais | Orientador/jurista | Produção real |
| PEND-05 | Publicação nas lojas exigida? | Orientador/escola | Backlog de release |
| PEND-06 | Metas RNF finais e dispositivos de teste disponíveis | Equipa/orientador | QA-007/008 |

## 3. Instruções permanentes ao programador/IA

(Resumo normativo; Volume V §9 é a versão completa.)
Ler RF/RN/SCR/TC da tarefa; apresentar plano antes de codificar; não inventar APIs, preços, resultados nem decisões; não implementar FUTURO nem pagamentos reais; validação e autorização no servidor; migracões versionadas; testes reais por tarefa; atualizar docs e `02_Registo_de_Decisoes.md` a cada mudança de comportamento; reportar ficheiros, comandos e resultados efetivamente verificados.

## 4. Controlo de mudança

Mudança de âmbito (ex.: promover RoadWatch completo ou social ao MVP) exige: entrada em `02` com alternativas/impacto, atualização de MoSCoW/roadmap/testes afetados e nova baseline (v1.1) — nunca edição silenciosa desta especificação.
