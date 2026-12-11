# VOLUME IX — Roadmap, Tarefas e Subtarefas

## 1. Método

Fases canónicas PM 0–14 (CON-10 resolvido assim; F1–F10 do MS mapeiam: F1→Fases 2–3, F2→5–6+11, F3→7, F4→8, F5→9, F6→10, F7→8B/RDW dentro da Fase 8, F8→12, F9→FUTURO, F10→13–14).
Estimativa = t-shirt para baseline de **um programador** (S ≤1 dia, M 2–3 dias, L ≈1 semana), sem datas: o calendário PAP é pendente (CON-12). Re-estimar com orientador/equipa real.
Cada linha do catálogo é uma tarefa executável; as fichas §4 expandem as críticas com subtarefas e critérios. **DoD:** RF+RN implementados, validação+permissões no servidor, testes executados com resultado real, lint/types sem erros, docs/decisões atualizadas, sem erros críticos conhecidos (Volume X).

```mermaid
flowchart LR
  F0[F0 Análise] --> F1[F1 UX] --> F2[F2 Infra] --> F3[F3 Auth]
  F3 --> F5[F5 Garage] --> F7[F7 Fuel/Mapa]
  F5 --> F8[F8 CarPool] --> F9[F9 Custos/Pagamentos]
  F9 --> F10[F10 DriveSmart] & FRD[RoadWatch MVP-lite] --> F12[F12 Admin]
  F12 --> F13[F13 Qualidade] --> F14[F14 Entrega]
  F6[Abastec.] -.- F5
  note1[Social Fase 4 = só doc FUTURO DEC-026]
```

Caminho crítico: F0→F1→F2→F3→F5→F8→F9→F13→F14. Paralelizável: Fuel (adaptador) com Garagem; RoadWatch após Mapa; Admin após auth/RoadWatch.

## 2. MVP por fatias (o que demonstrar primeiro)

| Fatia | Conteúdo | Gate de saída |
|---|---|---|
| S1 Fundação | Auth/perfil/i18n/tema, infra, healthcheck | TC-AUT passa; CI verde |
| S2 Garagem | Veículos, abastecimentos/consumo, despesas, manutenção/documentos | TC-REF/GAR passa |
| S3 Mapa/Fuel | Mapa, lista/filtros, fonte ou DEMO rotulado, favoritos, stale/offline | TC-FUEL passa |
| S4 Boleias+dinheiro | Viagem pública, pedido/aceite transacional, custos por troço, pagamentos/PDF | TC-RID-02 e TC-CST/PAG passam |
| S5 Inteligência/operação | DriveSmart essencial, RoadWatch lite, notificações, admin mínimo | TC-RDW/ADM passam |
| S6 Entrega | Hardening, acessibilidade, backups, manual/relatório/demo | Checklist Vol. XII |

## 3. Catálogo de tarefas

Pri.: M/S/C. Dep.: dependências. Est.: L/M/S.

### Fase 0 — Planeamento e análise
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| PLA-001 | Ratificar DEC-015…030 e assinar baseline v1.0 | M/S | — | Registo atualizado |
| PLA-002 | Confirmar orientador, calendário e formato de entrega | M/S | — | [INSERIR datas reais] sem inventar |
| PLA-003 | Fechar matriz RF↔MS↔RN↔TC | M/M | PLA-001 | Sem MUST órfão de teste |
| PLA-004 | Análise de riscos e plano de mitigação | M/S | — | Vol. I §6 revisto |
| PLA-005 | Inquérito PAP (desenho/ética, sem resultados presumidos) | S/M | PLA-002 | Instrumento + consentimento |
| PLA-006 | Pesquisa de mercado documental com fontes datadas | S/M | — | Bibliografia verificável |
| PLA-007 | Ficha DGEG/fonte PT (acesso, formato, licença, frequência) | M/M | — | Decisão adapter vs DEMO |
| PLA-008 | Fichas mapas/routing/push/e-mail (licença, quota, custo) | M/M | — | Tabela Vol. VII preenchida c/ fontes |
| PLA-009 | Spike Expo+MapLibre dev build | M/L | INF-001 | Mapa abre ou fallback decidido |
| PLA-010 | Spike NestJS+Prisma+PostGIS+lock | M/L | INF-001 | FOR UPDATE demonstrado |
| PLA-011 | Definir ambientes e estratégia de hosting demo | M/S | PLA-008 | Sem custos presumidos |
| PLA-012 | Backlog inicial importado (IDs A–H/I) | M/S | PLA-003 | Rastreabilidade visível |

### Fase 1 — UX/UI e prototipagem
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| UX-001 | Arquitetura de informação e mapa de navegação | M/S | PLA-001 | Vol. IV §2 aprovado |
| UX-002 | Design tokens e biblioteca de componentes | M/M | UX-001 | Tema claro/escuro |
| UX-003 | Protótipo registo→veículo→abastecimento | M/M | UX-002 | Teste TU-01 executado |
| UX-004 | Protótipo criar viagem→aceitar pedido | M/M | UX-002 | TU-02 |
| UX-005 | Protótipo declarar→confirmar pagamento | M/M | UX-002 | TU-03 sem confusão de cobrança |
| UX-006 | Protótipo FuelFinder com selos/stale/DEMO | M/M | UX-002 | TU-04 |
| UX-007 | Protótipo RoadWatch (reportar/confirmar) | M/M | UX-002 | TU-05, aviso não conduzir |
| UX-008 | Revisão acessibilidade dos protótipos | M/S | UX-003..007 | Checklist Vol. X |
| UX-009 | Copy PT/EN dos fluxos-core | M/M | UX-003..007 | Chaves i18n completas |
| UX-010 | Ícones/estados vazios/erro/offline | S/S | UX-002 | Catálogo Vol. IV |

### Fase 2 — Infraestrutura
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| INF-001 | Monorepo pnpm + estruturas apps/packages | M/M | PLA-010 | Build vazio verde |
| INF-002 | Docker PostgreSQL+PostGIS+Mailpit local | M/S | INF-001 | `compose up` reprodutível |
| INF-003 | Prisma schema base + migração inicial | M/M | INF-002 | migrate deploy limpo |
| INF-004 | Config por ambiente e segredos locais | M/S | INF-001 | Sem segredo no git |
| INF-005 | CI: lint/types/unit/build | M/M | INF-001 | Falha bloqueia merge |
| INF-006 | Healthcheck + logs estruturados/requestId | M/S | INF-003 | Sem PII em logs |
| INF-007 | OpenAPI/Swagger inicial | S/S | INF-003 | Endpoint de exemplo |
| INF-008 | Staging demo (se hosting aprovado) | S/M | PLA-011 | HTTPS + backup |
| INF-009 | Script seed de teste/DEMO rotulado | M/S | INF-003 | DEMO identificável |
| INF-010 | Backup/restore ensaiado | M/M | INF-008 | Restore registado (TC-OPS-01) |

### Fase 3 — Autenticação e perfis
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| AUT-001 | Registo + verificação de e-mail | M/M | INF-005 | RF-AUT-001/005, TC-AUT-01 |
| AUT-002 | Login/logout/refresh/revogação | M/M | AUT-001 | TC-AUT-02 |
| AUT-003 | Recuperar/redefinir palavra-passe | M/M | AUT-001 | Token 1 uso |
| AUT-004 | Alterar palavra-passe + sessões | S/M | AUT-002 | Revogação |
| AUT-005 | Perfil/foto/definições | M/M | AUT-001 | Só próprio |
| AUT-006 | i18n PT/EN + tema | M/M | AUT-005 | TC-GEN-01 |
| AUT-007 | Push tokens e preferências (infra notif.) | M/M | AUT-005 | Sem permissão degrada |
| AUT-008 | Exportação/eliminação (backend) | M/L | AUT-001 | TC-GEN-02 |

### Fase 4 — Social (DEC-026: só documentação FUTURO)
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| SOC-001 | Capítulo futuro amigos/grupos/votação/chat/avaliações/recorrências (Vol. XIII) | S/S | PLA-001 | Sem código/tabelas MVP |
| SOC-002 | Nota de arquitetura futura (tempo-real/moderação) | C/S | SOC-001 | Riscos registados |

### Fase 5 — MyGarage
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| GAR-001 | CRUD veículos próprios por tipo | M/L | F3 | RF-GAR-001/002 |
| GAR-002 | Principal/ativo e lista | M/S | GAR-001 | 1 principal |
| GAR-003 | Ficha emprestada + converter/descartar | M/M | GAR-001 | TC-GAR-02 |
| GAR-004 | Documentos PT + alertas | M/M | GAR-001 | RN-GAR-06 |
| GAR-005 | Manutenção + lembretes data/km | M/M | GAR-001 | RN-GAR-05 |
| GAR-006 | Exportar garagem | S/S | GAR-001 | CSV/PDF próprio |

### Fase 6 — Abastecimentos e despesas
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| REF-001 | Registar abastecimento valor→litros | M/M | GAR-001, FUEL-003* | RF-REF-001 (*preço declarado se fonte indisponível) |
| REF-002 | Consumo full-to-full + insuficiência | M/M | REF-001 | TC-REF-01 |
| REF-003 | Correção auditada + recálculo | S/M | REF-001 | Evento visível |
| REF-004 | Despesas/categorias/totais | M/M | GAR-001 | RF-GAR-006 |
| REF-005 | Histórico pesquisável | M/S | REF-001 | Filtros |

### Fase 7 — FuelFinder e Mapa
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| FUEL-001 | Adaptador fonte PT ou DEMO rotulado (gate PLA-007) | M/L | PLA-007 | Proveniência em todos os preços |
| FUEL-002 | Ingestão/cache agendado idempotente | M/M | FUEL-001 | Sem duplicar estações |
| FUEL-003 | API lista/detalhe/filtros/ordenação | M/M | FUEL-002 | RN-FUEL-02 |
| FUEL-004 | Mapa+lista acessível, localização manual | M/L | UX-006 | TU-04 |
| FUEL-005 | Favoritos | S/S | FUEL-003 | RF-FUEL-006 |
| FUEL-006 | Alertas de preço | S/M | FUEL-002 | SHOULD, frequência limitada |
| FUEL-007 | Postos na rota (se routing aprovado) | C/L | FUEL-003, RID-002 | COULD gated |

### Fase 8 — CarPool público + RoadWatch MVP-lite
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| RID-001 | Criar viagem + stops/troços | M/L | GAR-003 | RF-RID-001 |
| RID-002 | Routing ou distância declarada | M/M | PLA-009 | Fonte mostrada |
| RID-003 | Pesquisa/detalhe/filtros | M/M | RID-001 | RF-RID-004/005 |
| RID-004 | Pedidos + expiração | M/M | RID-001 | Não ocupa lugar |
| RID-005 | Aceitar/recusar transacional | M/L | RID-004 | TC-RID-02 obrigatório |
| RID-006 | Cancelamentos + notificações | M/M | RID-005 | RN-RID-05 |
| RID-007 | Editar viagem + recálculo | S/M | RID-001 | Versão de custo |
| RID-008 | Participantes/histórico/favoritos | M/S | RID-005 | RF-RID-009..011 |
| RDW-001 | Reportar alerta + TTL/anti-duplicado | M/L | FUEL-004 | RN-RDW-01/02/05 |
| RDW-002 | Confirmar/resolver/expirar job | M/M | RDW-001 | RN-RDW-03/04, TC-RDW |
| RDW-003 | Mapa/lista RoadWatch acessível | M/M | RDW-001 | Sem autor público |
| RDW-004 | Denunciar→fila moderação | M/S | RDW-001, ADM-004 | RF-RDW-006 |

### Fase 9 — Custos e pagamentos
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| CST-001 | Motor proporcional por troço | M/L | RID-001 | Ex. Vol. III, TC-CST |
| CST-002 | Igual/personalizada auditadas | M/M | CST-001 | Soma confere |
| CST-003 | Versionamento em edição/cancelamento | M/M | CST-001 | RN-CST-05 |
| PAG-001 | Declarar pagamento (métodos, sem dados bancários) | M/M | CST-001 | RN-PAG-05 |
| PAG-002 | Confirmar/parcial/recusar + saldos | M/M | PAG-001 | TC-PAG-01 |
| PAG-003 | Correções append-only | M/M | PAG-001 | Auditoria |
| PAG-004 | PDF resumo servidor | S/M | PAG-002 | Só participantes |
| PAG-005 | Lembretes pendentes | S/S | PAG-002, NOT-002 | RN-NOT-02 |

### Fase 10 — DriveSmart; Fase 11 — Manutenção/documentos (integração)
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| DS-001 | Agregados dashboard | M/M | REF-002, PAG-002 | Só próprios |
| DS-002 | Gráficos mensais/consumo | S/M | DS-001 | Períodos |
| DS-003 | Poupança estimada boleias (fórmula/limites) | S/M | CST-001 | RN-DS-01 |
| DS-004 | Deteção aumento consumo + recomendações | S/M | REF-002 | Explicáveis; TU/insuficiência |
| DS-005 | Comparar veículos | C/M | DS-001 | COULD |
| MAN-001 | Ligar lembretes manutenção/docs a notificações | M/M | GAR-004/005 | RN-GAR-05 |
| MAN-002 | Ecrã «próximos prazos» no Início/DriveSmart | S/S | MAN-001 | Sem verificação oficial |

### Fase 12 — Administração e operação
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| ADM-001 | App admin + login RBAC separado | M/M | F3 | TC-ADM-01 |
| ADM-002 | Pesquisa/detalhe mascarados | M/M | ADM-001 | DEC-024 |
| ADM-003 | Suspender/reativar c/ motivo (ADMIN) | M/M | ADM-002 | Auditado |
| ADM-004 | Fila denúncias/RoadWatch | M/M | RDW-004 | RF-ADM-006 |
| ADM-005 | Estatísticas agregadas c/ limiar | S/M | ADM-002 | Sem identificação |
| ADM-006 | Audit logs (ADMIN) | M/S | ADM-003 | Append-only |
| ADM-007 | Runbooks e monitorização mínima | M/M | INF-010 | Vol. XI |

### Fase 13 — Qualidade e segurança
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| QA-001 | Unitários fórmulas/estados | M/M | CST/REF | CI |
| QA-002 | Integração API/BD/transações | M/L | RID-005 | TC-RID-02 |
| QA-003 | E2E fluxos-core (Maestro ou equiv.) | M/L | Slices 1–5 | Evidência real |
| QA-004 | Segurança/permissões/privacidade | M/M | ADM-001 | TC-ADM/SEC |
| QA-005 | Offline/cache/fornecedor em baixo | M/M | FUEL-004 | TC-FUEL |
| QA-006 | Acessibilidade/i18n/teama escuro | M/M | UX-008 | Checklist |
| QA-007 | Performance básica (p95 local) | S/S | QA-002 | Sem otimização prematura |
| QA-008 | Compatibilidade Android/iOS representativa | M/M | QA-003 | Matriz de dispositivos testados |
| QA-009 | Backup/restore + regressão | M/S | INF-010 | TC-OPS-01 |

### Fase 14 — Entrega PAP
| ID | Tarefa | Pri/Est | Dep | Aceitação |
|---|---|---|---|---|
| DEL-001 | Manual do utilizador | M/M | S6 | Screenshots reais etiquetados DEMO |
| DEL-002 | Manual técnico (build/run/teste) | M/M | QA-009 | Reprodutível por terceiro |
| DEL-003 | Relatório PAP com evidências reais recolhidas | M/L | QA-009 | Sem resultados inventados |
| DEL-004 | Inquérito/usabilidade: executar só se aprovado e registar método | S/M | PLA-005 | Resultados reais ou omissão declarada |
| DEL-005 | Guião e ensaio de demonstração (12 min) | M/M | DEL-001 | Fallbacks offline/DEMO |
| DEL-006 | Dados/contas de demonstração rotulados | M/S | INF-009 | Sem dados reais |
| DEL-007 | Revisão final DOC×código×testes | M/M | QA/DEL-003 | Lista de desvios resolvidos |
| DEL-008 | Apresentação PAP + backup de slides | M/M | DEL-003 | Ensaio cronometrado |

## 4. Fichas críticas (subtarefas e critérios — não usar «funciona bem»)

**RID-005 Aceitar transacional.** Sub: bloquear ride; somar ocupação por troço; rejeitar parcial sobre-lotado; idempotência; notificar; teste concorrência. Aceitação: 20 paralelos/1 lugar ⇒ 1 `ACCEPTED`, restantes `409`; nenhuma quota sem aceite.

**CST-001 Motor por troço.** Sub: construir troços a partir de stops; portagens por troço/global; arredondamento RN-CST-06; pré-visualização e persistência. Aceitação: Exemplos A/B/C do Vol. III ao cêntimo.

**PAG-002 Confirmar/parcial.** Sub: máquina de estados; saldos por eventos; recusar sem motivo impossível; notificações. Aceitação: parcial 4€+6€ de quota 10€ ⇒ `PAID`, saldo 0; correção não apaga eventos.

**FUEL-001 Fonte.** Sub: ficha PLA-007; adapter; testes contrato com fixture; badge DEMO/cache. Aceitação: nenhum preço sem `source+fetchedAt` ou selo DEMO; falha simulada mostra stale/indisponível.

**RDW-002 Expiração/confirmações.** Sub: TTL por tipo; unicidade feedback; regra 3 resoluções; job idempotente; moderação. Aceitação: alerta com TTL vencido não aparece como ativo mesmo com job atrasado (leitura filtra por data).

**AUT-002 Sessões.** Sub: hash/rotação/revogação família; secure store; expiração; revogar remoto. Aceitação: refresh reutilizado derruba família e obriga login (comportamento registado no teste).

**ADM-002 Mascaramento.** Sub: serializer por papel; testes 403/máscara; auditoria de acesso sensível. Aceitação: payload SUPORTE não contém e-mail completo, coordenadas exatas nem montantes.

**INF-010 Backup.** Sub: backup encriptado local/staging; restore em BD vazia; smoke login+viagem. Aceitação: restore executado e registado com data/resultado real.

## 5. Subtarefas das tarefas maiores (decomposição executável)

Cada linha decompõe a tarefa indicada; concluir a tarefa = concluir as subtarefas e a aceitação da ficha/catálogo.

| Tarefa | Subtarefas |
|---|---|
| PLA-007 | 1. Consultar fonte oficial PT e registar URL/data; 2. Identificar formato/acesso/licença/frequência; 3. Testar leitura com fixture; 4. Decidir adapter vs DEMO e registar DEC |
| PLA-008 | 1. Ficha MapLibre/tiles; 2. Ficha routing/geocode; 3. Ficha push/e-mail; 4. Tabela comparativa custo/licença/quota c/ fontes |
| PLA-009 | 1. Expo dev build mínimo; 2. Mapa com marcador e lista; 3. Permissão de localização; 4. Decidir fornecedor/fallback |
| PLA-010 | 1. Docker PostGIS; 2. Instalação Prisma; 3. Transação com lock em paralelo; 4. Registar versões e resultado |
| UX-003 | 1. Fluxo registo; 2. Formulário veículo; 3. Abastecimento rápido; 4. Rever erros de usabilidade TU-01 |
| UX-004 | 1. Criar viagem; 2. Detalhe por troço; 3. Pedir lugar; 4. Aceitar como condutor |
| UX-005 | 1. Declarar pagamento; 2. Confirmar/parcial; 3. Saldo e histórico; 4. Pré-visualizar PDF |
| UX-006 | 1. Mapa e lista; 2. Filtros/ordenação; 3. Selos fonte/idade/DEMO; 4. Alternativa manual sem GPS |
| UX-007 | 1. Lista de alertas; 2. Reportar em 2 toques; 3. Confirmar/resolver; 4. Aviso «não a conduzir» |
| INF-001 | 1. Estrutura apps; 2. Pacotes partilhados vazios tipados; 3. Scripts raiz; 4. README de arranque |
| INF-003 | 1. Schema inicial; 2. Migração; 3. Seed mínimo; 4. Teste migração limpa |
| INF-005 | 1. Lint/types; 2. Unitários; 3. Builds; 4. Branch protection/merge gate |
| AUT-001 | 1. Endpoint registo; 2. Hash e unicidade e-mail; 3. Token de verificação; 4. Bloqueio de não verificado |
| AUT-002 | 1. Access/refresh; 2. Rotação/família; 3. Secure store; 4. Revogação por dispositivo |
| AUT-008 | 1. Geração de exportação; 2. Fluxo eliminação; 3. Anonimização; 4. Teste TC-GEN-02 |
| GAR-001 | 1. Campos por tipo; 2. Validação matrícula/ano/consumo; 3. CRUD; 4. Foto opcional validada |
| GAR-003 | 1. Campos mínimos emprestado; 2. Expiração/arquivo; 3. Converter; 4. Descartar com aviso |
| GAR-004 | 1. Tipos IPO/IUC/seguro/outro; 2. Alerta por data; 3. Rótulo não verificado; 4. Ecrã próximos prazos |
| GAR-005 | 1. Registo manutenção; 2. Alvo data e/ou km; 3. Editar sugestão; 4. Disparo/teste RN-GAR-05 |
| REF-001 | 1. Preço vigente/declarado; 2. Cálculo litros; 3. Posto/km/validação; 4. Persistência |
| REF-002 | 1. Identificar intervalos completos; 2. Fórmula; 3. Insuficiente sinalizado; 4. Recálculo após correção |
| REF-004 | 1. Categorias; 2. CRUD; 3. Totais por período/veículo; 4. Filtros |
| FUEL-001 | 1. Adapter interface; 2. Ingestão fonte ou seed DEMO; 3. Proveniência obrigatória; 4. Teste de contrato com fixture |
| FUEL-002 | 1. Job agendado; 2. Upsert idempotente; 3. Cache/TTL; 4. Log sem PII |
| FUEL-004 | 1. Mapa MapLibre/fallback; 2. Lista equivalente; 3. Geolocalização/manual; 4. Estados offline/stale |
| RID-001 | 1. Stops ordenados; 2. Lugares/data; 3. Veículo; 4. Publicar |
| RID-002 | 1. Chamar routing; 2. Guardar distância por troço; 3. Fallback declarado; 4. Mostrar fonte |
| RID-006 | 1. Motivo obrigatório; 2. Estados; 3. Libertar troços; 4. Notificar e recalcular |
| RDW-001 | 1. Tipos/TTL; 2. Ponto mapa/manual; 3. Anti-duplicado; 4. Persistir sem autor público |
| RDW-002 | 1. Feedback único; 2. Regra 3 resoluções; 3. Job expiração; 4. Leitura filtra expirados |
| CST-001 | 1. Troços; 2. Combustível; 3. Portagens; 4. Quotas/arredondamento |
| PAG-002 | 1. Confirmar; 2. Parcial; 3. Recusar c/ motivo; 4. Saldos por eventos |
| PAG-004 | 1. Template; 2. Gerar servidor; 3. Autorização; 4. Teste conteúdo vs API |
| DS-004 | 1. Limiar dados mínimos; 2. Média móvel consumo; 3. Texto explicável; 4. Suprimir sem dados |
| ADM-001 | 1. Login separado; 2. Papéis; 3. Guardas servidor; 4. Teste USER proibido |
| ADM-002 | 1. Serializer mascarado; 2. Pesquisa; 3. Detalhe operacional; 4. Auditar acessos sensíveis |
| ADM-004 | 1. Fila denúncias; 2. Remover alerta; 3. Motivo; 4. Feedback de estado |
| QA-002 | 1. Fixtures BD teste; 2. Testes API; 3. Concorrência; 4. Permissões negativas |
| QA-003 | 1. Fluxo garagem; 2. Fluxo boleia/pagamento; 3. Fluxo RoadWatch; 4. Evidência com resultados reais |
| QA-004 | 1. Enumeração; 2. Escalada privilégio; 3. Segredos em logs; 4. Uploads/PDF |
| DEL-003 | 1. Recolher evidências; 2. Escrever por slices; 3. Limitações honestas; 4. Revisão cruzada com esta spec |
| DEL-005 | 1. Guião 12 min; 2. Contas/seed demo; 3. Ensaio 1; 4. Ensaio com fallback offline |

**Total planeado:** 111 tarefas de catálogo (contagem verificada das linhas §3) + 42 tarefas decompostas acima (168 subtarefas numeradas) + 8 fichas críticas da §4 = **mais de 280 itens identificáveis**, sem tarefas inventadas para inflacionar a contagem.
