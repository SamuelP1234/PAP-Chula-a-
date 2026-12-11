# VOLUME II — Requisitos Funcionais e Não Funcionais

## 1. Método e leitura

- IDs `RF-<módulo>-NNN` são canónicos v1.0; a coluna «Fonte MS» preserva A–H/I.
- **Tier A** (§3): MUST do MVP — ficha completa (ator, pré-condições, fluxo, validações, regras RN, permissões, notificações, persistência, critérios de aceitação, teste).
- **Tier B** (§2, prioridade SHOULD): especificação funcional completa no catálogo; ficha detalhada apenas quando tocar segurança/dinheiro/concorrência.
- **Tier C** (COULD/FUTURO): intenção, valor e critério de entrada; detalhe só após gate (Volume XIII). Não implementar sem repriorização registada.
- Prioridades MoSCoW: **M**UST, **S**HOULD, **C**OULD, **F**UTURO/WON'T nesta entrega.

## 2. Catálogo funcional

### 2.1 Contas, perfil e plataforma (AUT/GEN/NOT)

| ID | Requisito | Fonte | Pri. | Critério de aceitação (síntese) |
|---|---|---|---|---|
| RF-AUT-001 | Registo com e-mail + palavra-passe (hash Argon2id) | A01 | M | Conta criada, sessão iniciada, duplicado recusado sem enumerar contas |
| RF-AUT-002 | Login/logout, access curto + refresh rotativo revogável | A02 | M | Refresh invalida após logout/revogação; expiração tratada |
| RF-AUT-003 | Recuperação de palavra-passe por token de uso único/expiração | A03 | M | Token antigo inválido após uso; resposta não revela existência da conta |
| RF-AUT-004 | Alterar palavra-passe autenticado | A10 | M | Exige atual; revoga outras sessões (config.) |
| RF-AUT-005 | Verificação de e-mail obrigatória para publicar/reservar/reportar | A11 | M | Não verificado: leitura permitida, publicação bloqueada com explicação |
| RF-AUT-006 | Consultar/editar perfil (nome, foto, preferências) | A04/A05 | M | Só o próprio edita; foto validada (tipo/tamanho) |
| RF-AUT-007 | Definições de privacidade e de notificações por categoria | A09/H06 | M | Preferência persiste e é respeitada nas notificações |
| RF-AUT-008 | Gestão de sessões (listar/revogar dispositivos) | A02 | S | Revogação imediata no servidor |
| RF-AUT-009 | Eliminação de conta e exportação RGPD (ver RF-GEN-005) | A07/H10 | M | Fluxo com confirmação, anonimização e registo (Vol. VIII) |
| RF-AUT-010 | Histórico de atividade do utilizador | A06 | S | Linha temporal própria, filtrável |
| RF-GEN-001 | PT e EN completos (chaves, datas, moeda) | A08/H01/H02 | M | Nenhum texto de UI só em PT no modo EN (amostragem TC-GEN-01) |
| RF-GEN-002 | Modo claro/escuro e do sistema | H03 | M | Tema persiste; contraste AA nos componentes principais |
| RF-GEN-003 | Ajuda, termos e política de privacidade em app | H07/H08/H09 | M | Versão dos textos identificada |
| RF-GEN-004 | Localização manual sempre disponível | H05 | M | Todos os fluxos geográficos funcionam sem permissão GPS |
| RF-GEN-005 | Exportar dados pessoais (JSON/CSV) e eliminação/anonimização | H10 | M | Export só do próprio; eliminação irreversível após prazo de graça definido |
| RF-GEN-006 | Histórico transversal pesquisável/filtrável por área | PM §4.13 | S | Filtros por tipo/período; sem dados de terceiros |
| RF-NOT-001 | Inbox in-app de notificações | H04/B20 | M | Não lida/lida, paginação, deep-link para entidade |
| RF-NOT-002 | Push (Expo Notifications) com registo de dispositivo | H04/B20 | M | Token inválido é desativado; sem permissão, inbox continua |
| RF-NOT-003 | E-mail transacional (verificação, reset, segurança) | A03/A11 | M | Templates PT/EN; sem tokens em logs |
| RF-NOT-004 | Preferências por categoria/evento (Volume III, RN-NOT) | H04/H06 | M | Categoria desligada não envia push; inbox de segurança mantém-se |

### 2.2 CarPool público, custos e pagamentos (RID/CST/PAG)

| ID | Requisito | Fonte | Pri. | Critério de aceitação |
|---|---|---|---|---|
| RF-RID-001 | Criar viagem pública: origem/destino, paragens, data/hora, lugares, veículo próprio/emprestado | B01–B04 | M | Validações RN-RID; veículo utilizável |
| RF-RID-002 | Estimar distância/tempo por routing **ou** distância declarada rotulada | B22 | M | Fonte da distância sempre mostrada; sem routing não inventa tempo |
| RF-RID-003 | Editar viagem pelo condutor antes de aceites/departure conforme RN | B14 | M | Aceites são notificados; custos recalculados com versão |
| RF-RID-004 | Pesquisar e filtrar (origem/destino/data/lugares) e ordenar | B06–B08/B23 | M | Só viagens públicas futuras com lugares >0; paginação estável |
| RF-RID-005 | Detalhe da viagem com paragens, lugares por troço, custo estimado e regras | B09 | M | Passageiro vê custo do **seu** troço, não o total |
| RF-RID-006 | Solicitar participação (pedido, não reserva) | B10 | M | Condutor não pede na própria viagem; pedido não ocupa lugar |
| RF-RID-007 | Aceitar/recusar pedidos com transação anti-sobre-lotação | B11 | M | Aceites ≤ lugares **por troço**, mesmo com concorrência |
| RF-RID-008 | Cancelar pedido/reserva com motivo; cancelar viagem pelo condutor | B12/B15 | M | Liberta troços, notifica, recalcula, preserva histórico |
| RF-RID-009 | Lista de participantes/estados visível a participantes | B13 | M | Não participante não vê contactos nem recolhas exatas |
| RF-RID-010 | Minhas viagens/participações e histórico | B16 | M | Estados e custos versionados visíveis |
| RF-RID-011 | Favoritar viagem/posto (atalhos) | B25/D10 | S | Favorito próprio, não afeta disponibilidade |
| RF-RID-012 | Recomendação de compatibilidade/desvio (informativa) | B24 | C | Mostra desvio estimado e pressupostos; nunca aceita automaticamente |
| RF-CST-001 | Estimativa de combustível `(D/100)×CM×P` com dados do veículo | C01 | M | Pressupostos visíveis; sem consumo/preço usa valor declarado rotulado |
| RF-CST-002 | Portagens por troço/global com entrada do condutor | C03 | M | Atribuição RN-CST-03 |
| RF-CST-003 | Divisão proporcional por km-participante (omissão) | C02/C04 | M | Método gravado na viagem; exemplos TC-CST passam |
| RF-CST-004 | Divisão igual e personalizada (override auditado) | C04 | M | Soma das quotas = total ± arredondamento documentado |
| RF-CST-005 | Recálculo versionado em edição/cancelamento/desistência | C14 | M | Versões anteriores legíveis; pagos confirmados não mudam sem correção |
| RF-PAG-001 | Passageiro declara pagamento externo (método, valor, data) | C05–C08 | M | Sem dados bancários/cartão real; valor ≤ esperado salvo justificação |
| RF-PAG-002 | Condutor confirma/recusa ou marca parcial | C09 | M | Só o condutor da viagem confirma o seu recebimento |
| RF-PAG-003 | Saldos por reserva: esperado/recebido/pendente/parcial | C10–C12 | M | Recalculado de eventos; nunca editado diretamente |
| RF-PAG-004 | Correção/cancelamento de registo com auditoria | C14 | M | `PAYMENT_EVENTS` append-only; motivo obrigatório |
| RF-PAG-005 | Histórico de pagamentos e totais por viagem/utilizador | C13 | M | Filtros por estado/método/período |
| RF-PAG-006 | Resumo PDF da viagem (custos, quotas, pagamentos) | C15 | M | PDF gerado no servidor, só participantes/admin mascarado |
| RF-PAG-007 | Lembretes de pagamento pendente (respeitando RF-NOT-004) | C16 | S | Sem spam: 1 lembrete por janela configurada |

### 2.3 MyGarage, abastecimentos, despesas e manutenção (GAR/REF)

| ID | Requisito | Fonte | Pri. | Critério |
|---|---|---|---|---|
| RF-GAR-001 | Registar veículo próprio (campos por tipo: ligeiro/moto/outro) | E01 | M | Obrigatórios mínimos validados; matrícula mascarável no perfil público |
| RF-GAR-002 | Editar, desativar e remover veículo | E02/E03 | M | Remoção bloqueada/avisa se houver viagens futuras; histórico preservado/anonymizado conforme Vol. VIII |
| RF-GAR-003 | Lista, veículo principal e veículo ativo | E04 | M | Um principal; ativo usado por omissão em novas viagens |
| RF-GAR-004 | Ficha temporária de veículo emprestado | PM §4.6 | M | Só dados necessários; expira/arquiva sem apagar pagamentos associados já confirmados |
| RF-GAR-005 | Converter emprestado→próprio ou descartar ficha | PM §4.6 | M | Conversão preserva registos; descarte avisa e anonimiza |
| RF-GAR-006 | Despesas por categoria/valor/data/veículo | E11–E13 | M | Totais por categoria/período/veículo |
| RF-GAR-007 | Registo de manutenção/reparação com custo e km | E14 | M | km não retrocede salvo correção auditada (RN-GAR) |
| RF-GAR-008 | Lembretes por data e/ou km (editáveis, antecipáveis) | E15/E19 | M | Sugestões são editáveis; alerta só ao atingir condição |
| RF-GAR-009 | Documentos PT: IPO, seguro, IUC + genéricos configuráveis | E16–E18 | M | Datas inseridas tachadas como não verificadas oficialmente |
| RF-GAR-010 | Exportar garagem (PDF/CSV) | E20 | S | Só dados próprios |
| RF-REF-001 | Registar abastecimento: valor→litros pelo preço vigente/declarado | E05–E07 | M | Mostra preço/L, valor, litros calculados, posto e km |
| RF-REF-002 | Corrigir abastecimento com auditoria | E10 | S | Consumo recalculado; estado corrigido visível |
| RF-REF-003 | Consumo médio full-to-full com sinalização de insuficiência | E08/E09 | M | Sem dados suficientes mostra «insuficiente», nunca zero inventado |
| RF-REF-004 | Histórico de abastecimentos por veículo/período | E10 | M | Filtros e ordenação por data/km |

### 2.4 FuelFinder/Mapa, DriveSmart, RoadWatch, Admin

| ID | Requisito | Fonte | Pri. | Critério |
|---|---|---|---|---|
| RF-FUEL-001 | Mapa/lista de postos próximos ou por localização manual | D01/D13 | M | Sem GPS funciona por pesquisa manual |
| RF-FUEL-002 | Preços por combustível com **fonte, timestamp e idade** | D02/D09/D16 | M | Badge atual/antigo/desconhecido/DEMO; sem preço não inventa |
| RF-FUEL-003 | Filtrar combustível/marca/distância; ordenar preço/distância | D03–D07 | M | Dados ausentes tratados e assinalados (RN38) |
| RF-FUEL-004 | Detalhe do posto (morada, horários se fonte tiver, preços) | D08 | M | Só dados da fonte; campo ausente = «não disponível» |
| RF-FUEL-005 | Cache de preços com aviso de idade/indisponibilidade | D14/D15 | M | Offline mostra cache datada ou indisponibilidade clara |
| RF-FUEL-006 | Favoritar postos | D10 | S | Lista de favoritos própria |
| RF-FUEL-007 | Alertas de preço (limiar do utilizador) | D12 | S | Só com fonte válida; frequência limitada |
| RF-FUEL-008 | Postos ao longo da rota/desvio máximo | D11 | C | Requer routing; sem routing fica indisponível explicado |
| RF-DS-001 | Dashboard: gasto do mês, km, consumo, viagens, documentos próximos | F01 | M | Agregados apenas de dados próprios |
| RF-DS-002 | Gráficos despesas mensais e consumo por veículo | F02/F03/F09 | S | Período selecionável; dados insuficientes assinalados |
| RF-DS-003 | Estatísticas de viagens e poupança estimada de boleias | F04/F05 | S | Estimativa com fórmula/limitações; nunca garantia |
| RF-DS-004 | Comparar veículos (custo/km, consumo) | F06 | C | Só onde há dados comparáveis |
| RF-DS-005 | Deteção de aumento de consumo e recomendações explicáveis | F07/F08 | S | Cada recomendação cita dados+regra+resultado (RN-DS) |
| RF-DS-006 | Pontos/distintivos | F10 | F | FUTURO (DEC-026 análogo); sem implementação |
| RF-RDW-001 | Mapa/lista de alertas ativos (sem identidade do autor) | I01/I09 | M | Expirados ocultos por omissão; tipo/data/local visíveis |
| RF-RDW-002 | Reportar alerta (tipo, local por mapa/manual, descrição opcional) | I02–I08 | M | Só registados verificados; anti-duplicado próximo proposto |
| RF-RDW-003 | Confirmar «continua ativo» | I10 | M | Autor não se autoconfirma; contadores por utilizador único |
| RF-RDW-004 | Indicar resolução → estado resolvido por regras RN-RDW | I11 | M | Autor/moderador ou 3 distintos resolvem |
| RF-RDW-005 | Expiração automática por tipo (TTL) | I14 | M | Job no servidor; expirado não conta como ativo |
| RF-RDW-006 | Denunciar abuso/duplicado e moderação admin | I15 | M | Fila ADMIN/SUPORTE com auditoria |
| RF-RDW-007 | Alertas próximos/em rota proativos | I12/I13 | C | MVP: apenas consulta no Mapa; push por proximidade = COULD |
| RF-ADM-001 | Login admin separado, RBAC ADMIN/SUPORTE | G01/G13 | M | Conta utilizador normal não acede; 2FA = C (Volume VIII) |
| RF-ADM-002 | Pesquisar utilizadores com dados mascarados | G02/G03 | M | E-mail/nome mascarados p/ SUPORTE; sem localização/finanças |
| RF-ADM-003 | Detalhe operacional mínimo + estado da conta | G04 | M | Motivo em ações sensíveis; acesso registado |
| RF-ADM-004 | Suspender/reativar contas (só ADMIN) | G05/G06 | M | Utilizador suspenso perde sessões; motivo obrigatório |
| RF-ADM-005 | Consultar viagens/reportes operacionais mascarados | G07 | M | Sem contactos nem recolhas exatas |
| RF-ADM-006 | Gerir denúncias e moderar alertas/conteúdos | G08–G10 | M | Decisão + motivo + auditoria |
| RF-ADM-007 | Estatísticas agregadas com limiar mínimo de contagem | G11 | S | Sem células identificáveis (<5 agrupado) |
| RF-ADM-008 | Logs de auditoria consultáveis (só ADMIN) | G12 | M | Append-only; exportação restrita |
| RF-ADM-009 | Tickets de suporte mínimos | PM §4.12 | C | Sem dados pessoais livres em excesso; ponte futura |

### 2.5 FUTURO (Tier C — sem implementação, Volume XIII)

`RF-SOC-001` amigos · `RF-GRP-001` grupos/convites/membros · `RF-VOT-001` votação · `RF-MSG-001` chat viagem/grupo · `RF-REV-001` avaliações · `RF-RID-020` recorrências de viagem · `RF-DS-006` gamificação · `RF-SUB-001` planos/subscrições · `RF-PAYREAL-001` pagamentos reais. Cada um tem entrada, valor, pré-condições e por que foi adiado no Volume XIII.

## 3. Fichas detalhadas Tier A (MUST)

> Campos abreviados: **Ator/Pré** · **Fluxo** · **Validações/Regras** (RN do Vol. III) · **Saída/Persistência** · **Permissão/Notificação** · **Aceitação/Teste**.

### RF-AUT-001…005 — Conta e sessões
- **Ator/Pré:** visitante; e-mail válido, palavra-passe ≥ política Vol. VIII. **Fluxo:** registo → verificação enviada → login; refresh rotativo; reset por token 30 min* (*valor proposto v1.0, configurar). **Validações:** e-mail único normalizado; rate-limit login/reset; resposta anti-enumeração. **Persistência:** `USERS`, `USER_SESSIONS`, tokens só hash. **Permissão:** ações privadas exigem sessão (RN-AUT-01). **Aceitação:** verificado publica/reserva/reporta; não verificado é bloqueado com CTA. **Testes:** TC-AUT-01…05.

### RF-RID-001/002 — Criar viagem pública
- **Ator/Pré:** condutor verificado com veículo próprio/emprestado. **Fluxo:** locais (manual/mapa/geocode) → paragens ordenadas → data/hora futura, lugares 1–9* → veículo/consumo/preço → publicar. **Validações:** origem≠destino; lugares ≥1; data futura; troços derivados. **Saída:** viagem `SCHEDULED`, seg. `RIDES`+`RIDE_STOPS`+distâncias por troço (routing ou declaradas rotuladas). **Notificação:** nenhuma (pública). **Aceitação:** detalhe mostra lugares livres por troço. **Testes:** TC-RID-01.

### RF-RID-004/005 — Pesquisar e detalhar
- **Fluxo:** filtros origem/destino/data/lugares → lista paginada → detalhe com prévia de custo do troço do observador (sem reserva). **Validações:** só futuras `SCHEDULED` públicas; lugares por troço >0. **Privacidade:** morada exata do condutor nunca; recolha exata só após aceitação. **Aceitação:** filtros combináveis estáveis. **Testes:** TC-RID-03.

### RF-RID-006/007 — Pedido e aceitação transacional
- **Ator/Pré:** passageiro verificado; viagem futura; não é o condutor; sem pedido ativo duplicado. **Fluxo:** pedir (lugares+mensagem opcional) → condutor aceita/recusa. **Regra crítica:** aceitar bloqueia a linha da viagem, verifica capacidade **por troço** e insere como aceite na mesma transação; falha devolve `409 SEATS_UNAVAILABLE` (RN-RID-02). Pedidos expiram por omissão à partida/24h configurável*. **Aceitação:** 20 aceitações paralelas pelo último lugar ⇒ exatamente 1 aceite. **Testes:** TC-RID-02 (concorrência, obrigatório).

### RF-RID-008/009/010 — Cancelamentos e recálculo
- **Fluxo:** cancelar pedido/reserva/viagem com motivo obrigatório → estados atualizados → notificar afetados → nova versão de custo (RF-CST-005). **Validações:** só participantes/condutor; após partida só ADMIN com motivo. **Persistência:** `RIDE_CANCELLATIONS` imutável. **Aceitação:** lugares libertados e quotas recalculadas sem apagar versão anterior. **Testes:** TC-RID-04.

### RF-CST-001…005 — Custo por troço (DEC-020/027)
- **Fórmula:** custo_combustível_troço = `(km_troço/100)×consumo×preço`. Total viagem = Σ troços + portagens atribuídas. Quota proporcional: `custo_troço × (km_pessoa_troço/km_troço)` somado aos troços do participante; condutor incluído por omissão (configurável antes do 1.º aceite). Igual/personalizada: override gravado com autor/motivo. **Arredondamento:** por quota ao cêntimo; diferença de arredondamento atribuída ao condutor e mostrada. **Aceitação:** exemplos numéricos do Vol. III reproduzidos em TC-CST-01…03.

### RF-PAG-001…006 — Pagamento registado fora da app (DEC-019)
- **Fluxo:** passageiro declara (método: money/mbway/transfer/demo/other, valor, data) → estado `DECLARED`; condutor confirma `PAID`, recusa com motivo, ou aceita parcial `PARTIAL` (saldo continua). **Proibição:** nenhum campo aceita IBAN/cartão/credencial (RN-PAG). **Persistência:** `PAYMENTS` (estado atual derivado) + `PAYMENT_EVENTS` append-only com autor. **PDF:** resumo servidor com quotas e eventos. **Testes:** TC-PAG-01…04.

### RF-GAR-001/004/005 — Veículos próprios e emprestados
- **Fluxo:** formulário dependente do tipo (mínimos: marca/modelo/ano/combustível/consumo p/ custos) → guardar principal/ativo. Emprestado: ficha temporária com só dados de cálculo; converter mantém registos; descartar pede confirmação e avisa perda (anonimiza). **Aceitação:** viagem com emprestado calcula igual a próprio. **Testes:** TC-GAR-01/02.

### RF-REF-001/003 — Abastecimento e consumo
- **Fluxo:** veículo → posto (FuelFinder ou texto) → valor total + preço/L vigente/declarado → litros=`valor/preço`. Consumo full-to-full entre dois depósitos completos consecutivos: `litros_adquiridos_no_intervalo / km_percorridos ×100`; parcial sinalizado como estimativa fraca/não usada. **Validações:** km monotónico salvo correção; preço>0. **Testes:** TC-REF-01.

### RF-FUEL-001…005 — Postos com proveniência
- **Fluxo:** Mapa (segmento Combustível) ou lista → filtros/ordenação → detalhe. Cada preço: valor+combustível+`source`+`fetched_at`+estado (atual/antigo/desconhecido/DEMO). Cache servidor 15 min* + cliente offline; falha ⇒ cache datada ou indisponibilidade. **Aceitação:** sem rede a UI nunca finge preço atual. **Testes:** TC-FUEL-01…03. (*valores operacionais configuráveis, não factos externos.)

### RF-RDW-001…006 — RoadWatch MVP-lite (DEC-025)
- **Reportar:** registado verificado, tipo obrigatório, ponto (mapa/manual), severidade opcional, TTL por tipo. **Confirmar/resolver:** contadores únicos; autor não confirma o próprio; resolvido por autor/moderador/3 distintos. **Expirar:** job horário marca `EXPIRED`. **Privacidade:** autor nunca listado publicamente. **Aceitação:** expirado some de ativos; duplicado próximo (<100 m*, mesmo tipo, ativo) propõe confirmação em vez de novo reporte. **Testes:** TC-RDW-01…03.

### RF-DS-001/005 — Dashboard e recomendações
- **Fluxo:** agregados próprios (mês, veículo). Recomendação só se limiares RN-DS atingirem (ex.: consumo +15% vs. média móvel com ≥3 abastecimentos completos*) e mostra dados/regra/impacto estimado. **Aceitação:** sem dados suficientes, cartão explica o que falta. **Testes:** TC-DS-01.

### RF-ADM-001…006 — Admin mínimo auditado
- **Fluxo:** login separado → pesquisa mascarada → ação sensível com motivo → `AUDIT_LOGS`. SUPORTE não suspende nem vê exatos; ADMIN gere papéis/suspensões. **Aceitação:** tentativa SUPORTE de suspender ⇒ 403 + teste. **Testes:** TC-ADM-01…03.

### RF-GEN-005 — Exportação e eliminação
- **Fluxo:** pedir exportação (ficheiro gerado com prazo) ou eliminação → reafirmação palavra-passe → execução agendada → anonimização conforme matriz Vol. VIII, preservando obrigações legais sinalizadas. **Aceitação:** terceiro nunca exporta dados alheios; conta eliminada não autentica. **Testes:** TC-GEN-02.

## 4. Requisitos não funcionais

| ID | Categoria | Requisito mensurável (meta a validar, não resultado) |
|---|---|---|
| RNF-01 | Plataformas | Android/iOS via Expo dev build; admin em browser atual (Chrome/Safari/Firefox recentes) |
| RNF-02 | Segurança | HTTPS; Argon2id; tokens revogáveis; RBAC no servidor; rate-limit; segredos fora do repo (Vol. VIII) |
| RNF-03 | Privacidade | Minimização; localização contextual; mascaramento admin; logs sem PII/segredos |
| RNF-04 | Desempenho | API p95 <800 ms em rede local de teste (excl. routing externo); listas paginadas ≤50 |
| RNF-05 | Resiliência | Falha de routing/fonte/push degrada com aviso, sem bloquear garagem/conta |
| RNF-06 | Integridade | Dinheiro em cêntimos; transações em aceitação/cancelamento/pagamento; eventos append-only |
| RNF-07 | Usabilidade/acessibilidade | Alvos ≥44dp, contraste AA, labels/voz, foco visível; tarefas-core testadas (Vol. X) |
| RNF-08 | i18n/formatos | PT/EN, EUR, km, datas locais; `country_code` preparado (MVP funcional PT) |
| RNF-09 | Manutenibilidade | TS strict, lint, testes nos módulos críticos, OpenAPI gerada, decisões registadas |
| RNF-10 | Observabilidade | Logs estruturados, correlação por pedido, healthcheck; Sentry só com scrubbing PII |
| RNF-11 | Compatibilidade | Dispositivos comuns Android 10+*/iOS 15+* como alvo de teste a confirmar em spike |
| RNF-12 | Operação | Backups BD testados em restore antes da entrega; migracões reversíveis quando possível |

\* Valores operacionais propostos v1.0 — ajustar no spike/orientador, não são factos externos.

## 5. Fichas Tier B/C e rastreabilidade

Tier B segue o catálogo §2 (objetivo/critério) + regras do Vol. III; ao iniciar cada tarefa (Vol. IX), o programador regista a ficha completa na PR/tarefa antes de codificar (Volume V §9). Tier C não tem tarefas de implementação. Cada RF MUST/SHOULD tem pelo menos um TC no Volume X ou justificativa de cobertura por teste do fluxo-pai.
