# Registo de Decisões do Projeto Chula Aí

Atualizar sempre que o utilizador aprovar, alterar ou revogar uma decisão (PM §3.3).
Estados: **CONFIRMADO**, **PROPOSTA**, **PENDENTE**, **FUTURO**, **FORA DO ÂMBITO**.
Data = data de registo nesta análise (11/12/2026); fontes PM/MS sem data própria indicada.

---

## DEC-001 — Conceito e posicionamento

- **Problema:** enquadrar o produto sem o reduzir a «app de boleias».
- **Alternativas:** (a) plataforma de boleias; (b) ecossistema de apoio ao condutor com partilha de viagens.
- **Decisão:** (b) — gestão de veículos, custos, combustível, manutenção e mobilidade, com módulo social/CarPool.
- **Justificação:** PM §2.2, MS §1. **Impacto:** âmbito de 12 módulos; CarPool é componente importante, não o todo.
- **Estado:** CONFIRMADO. **Afeta:** todos os módulos RF.

## DEC-002 — Plataformas e superfícies

- **Decisão:** app móvel Android/iOS; painel administrativo web **separado**; registo aberto a pessoas elegíveis (elegibilidade por definir, ENT-201).
- **Estado:** CONFIRMADO (PM §2.3; MS §11–12). **Afeta:** arquitetura, admin (G).

## DEC-003 — Idiomas e expansão internacional

- **Decisão:** PT e EN no âmbito inicial; arquitetura preparada para outros países, moedas, unidades, formatos e fontes.
- **Estado:** CONFIRMADO (PM §2.3; MS H01/H02/A08 — duplicado a consolidar, CON-11). **Afeta:** i18n, FuelFinder, documentos.

## DEC-004 — Pagamentos fora da aplicação

- **Problema:** como tratar valores sem processar dinheiro real.
- **Decisão:** pagamentos ocorrem fora da app; sistema apenas regista (pagador, viagem, valor, data, método, estado, quem registou, quem confirmou, observações, histórico de alterações). Métodos: dinheiro, MB WAY, transferência bancária, cartão de demonstração, outro. **Nunca** recolher credenciais bancárias nem dados reais de cartões.
- **Estado:** CONFIRMADO (PM §4.5; MS RN17–RN26). Matriz de estados/atores: PENDENTE (ENT-106). **Afeta:** C, RF-CST/PAG.

## DEC-005 — Confirmação de reservas e lotação

- **Decisão:** pedido não ocupa lugar até aceitação do condutor; no servidor, transação/concorrência garante reservas aceites ≤ lugares.
- **Estado:** CONFIRMADO (PM §4.3; MS RN08/RN10). Expiração de pedidos e ocupação por troços: PENDENTE. **Afeta:** B08–B13, RF-RID.

## DEC-006 — Cancelamentos auditáveis

- **Decisão:** condutor/passageiro cancelam com motivo, responsável e data/hora registados; notifica participantes, liberta lugares, recalcula custos quando aplicável, preserva histórico. Nunca apagar o registo.
- **Estado:** CONFIRMADO (PM §4.3; MS RN12). Janelas/prazos e categorias de motivo: PENDENTE. **Afeta:** B12/B15, custos, notificações.

## DEC-007 — Transparência da fonte de combustível

- **Decisão:** cada preço mostra fonte, data/hora de atualização e idade dos dados; dados antigos/indisponibilidade assinalados; falha externa usa cache com aviso ou indisponibilidade explícita. Não afirmar existência de API sem comprovação.
- **Estado:** CONFIRMADO (PM §4.8; MS RN34–RN38, D09/D15/D16). **Afeta:** D, RF-FUEL.

## DEC-008 — Minimização de acesso no admin

- **Decisão:** menor privilégio, acesso por função (suporte ≠ administração), mascaramento de dados pessoais, justificação e registo de acessos a operações sensíveis, proteção reforçada de dados financeiros e de localização. Sem acesso indiscriminado a mensagens privadas.
- **Estado:** CONFIRMADO como princípio (PM §4.12; MS §11). Matriz role×dados: PENDENTE (ENT-110). **Afeta:** G, RGPD.

## DEC-009 — Localização contextual e manual

- **Decisão:** localização apenas quando necessária, com permissão e explicação de finalidade; nunca recolha contínua por defeito; alternativa por introdução manual.
- **Estado:** CONFIRMADO (PM §11; MS RNF14). Precisão mostrada a terceiros nos pontos de recolha: PENDENTE. **Afeta:** B, D, RoadWatch futuro.

## DEC-010 — RoadWatch fora do âmbito inicial

- **Decisão no PM:** evolução futura exclusiva; fora do MVP e da contagem funcional aprovada.
- **Conflito:** MS mantém «proposta pendente» e MoSCoW COULD (CON-02).
- **Estado:** CONFIRMADO no PM, **aguarda ratificação de harmonização** (ENT-002). **Afeta:** I01–I15 (só FUTURO).

## DEC-011 — Exclusões permanentes do âmbito inicial

- **Decisão:** sem pagamento real, sem navegação completa, sem GPS permanente, sem OBD, sem emissões/CO₂, sem transporte profissional (tipo Uber/Bolt).
- **Estado:** FORA DO ÂMBITO (MS §2; PM §4.5/§11). **Afeta:** todos os módulos.

## DEC-012 — Rastreabilidade dos identificadores A–H

- **Decisão:** preservar IDs A01–H10 do MS em backlog, requisitos, tarefas e testes; consolidar duplicados (A08/H01/H02; B20/H04) sem perder rasto. Novos conceitos do PM (amigos/grupos/votação) ganham IDs próprios na ETAPA C/D.
- **Estado:** CONFIRMADO (MS §0/§23). Total «105» do MS está errado (121) — CON-01, correção pendente de aprovação.

## DEC-013 — Subscrições e planos

- **Decisão:** não implementar agora. Apenas preparar arquitetura futura (planos, limites configuráveis, permissões por plano), sem preços/limites definidos.
- **Estado:** CONFIRMADO «não implementar» (PM §4.6); valores FUTURO/PENDENTE. **Afeta:** MyGarage (capacidade), permissões.

## DEC-014 — Documentação e língua

- **Decisão:** documentação integral em português de Portugal (AO90), formal/técnica, por volumes (PM §17), com requisitos, regras, tarefas e testes rastreáveis.
- **Estado:** CONFIRMADO (PM §2.1/§17). Estrutura detalhada aguarda ETAPA C.

---

## Decisões da entrevista (ETAPA B, Lote 1 parcial — 11/12/2026)

### DEC-015 — Hierarquia de fontes: harmonizar caso a caso (ENT-101 = C)

- **Decisão do utilizador:** nenhuma fonte prevalece automaticamente; cada divergência PM × MS é harmonizada e aprovada individualmente, com registo.
- **Impacto:** CON-01…CON-19 fecham uma a uma; propostas não sobem a decisão sem aprovação expressa.
- **Estado:** CONFIRMADO (resposta à entrevista). **Afeta:** governança documental.

### DEC-016 — RoadWatch entra no MVP (ENT-102 = C)

- **Decisão do utilizador:** RoadWatch **entra no MVP**, contrariando a recomendação da ETAPA A e o enquadramento «só futuro» do PM §4.14.
- **Consequências registadas:** I01–I15 e RN39–RN44 entram no âmbito a especificar (sujeito ao faseamento DEC-017); exige mapa/localização, quem reporta, confirmação/resolução, expiração, moderação/anti-abuso e testes próprios. **Não** implica integração Waze nem qualquer integração externa não validada. Sub-decisões de governação: ENT-102a (perguntas no ficheiro `03`).
- **Estado:** CONFIRMADO pelo utilizador (11/12/2026); risco de calendário assinalado. **Afeta:** RF-RDW (novo), I, fases, testes, admin/moderação.

### DEC-017 — MVP faseado (ENT-103 = A)

- **Decisão do utilizador:** MVP = núcleo ponta-a-ponta demonstrável primeiro; restante âmbito por fases/MoSCoW, com proposta detalhada a aprovar na ETAPA C.
- **Estado:** CONFIRMADO. **Afeta:** roadmap, prioridades, critérios de entrega.

### DEC-018 — Sem camada social no MVP (ENT-105 = D)

- **Decisão do utilizador:** no MVP apenas CarPool público, **sem** amigos/grupos/votação/chat (e, no pacote respondido, sem avaliações/recorrências).
- **Consequências registadas:** PM §4.2 (módulo 2) e elementos de grupo do PM §4.3 (viagens privadas de grupo, votação) ficam fora do MVP. Classificação final — FUTURO documentado vs. FORA DO ÂMBITO da PAP — aguarda ENT-105a; avaliações/recorrências pedem esclarecimento ENT-105b por poderem ser vistas como funcionalidades CarPool não-sociais.
- **Estado:** CONFIRMADO para o MVP. **Afeta:** B06–B25 (visibilidade), PM §4.2–4.3, ERD (sem FRIENDSHIPS/GROUPS no MVP salvo ENT-105a).

### DEC-019 — Pagamentos: passageiro declara, condutor confirma (ENT-106 = A)

- **Decisão do utilizador:** fluxo dual — passageiro declara pago (método/valor/data, fora da app) e condutor confirma, rejeita ou regista pagamento parcial; correções auditadas.
- **Impacto:** mapa de estados e permissões por ator na ETAPA C/D; métodos e proibição de dados reais mantêm-se (DEC-004).
- **Estado:** CONFIRMADO (promove a proposta RN25/PROP-007).

### DEC-020 — Custos: divisão proporcional por troços (ENT-107 = A)

- **Decisão do utilizador:** valor esperado = quota **proporcional à distância percorrida em cada troço**; divisão igual e personalizada permanecem alternativas; o condutor ser ou não incluído é configurável **antes** das reservas e fica registado na viagem. «Preço/passageiro» (B05) passa a resultado/override auditado, não fonte autónoma.
- **Pendentes associados:** valor por omissão de «condutor incluído» (ENT-107a) e tratamento das portagens por troço (ENT-107b) — não presumidos.
- **Estado:** CONFIRMADO (modelo). **Afeta:** RF-CST, RIDE_STOPS, RF-PAG, PDF de resumo.

### DEC-021 — Caminho crítico e faseamento (ENT-104, delegação de 11/12/2026)

- **Decisão delegada:** fundação → MyGarage → FuelFinder/Mapa → CarPool público + custos/pagamentos → RoadWatch MVP-lite → DriveSmart básico → Admin → endurecimento/entrega. CarPool e gestão de veículo são o núcleo demonstrável; RoadWatch entra faseado depois do núcleo (DEC-016), com âmbito MVP-lite delimitado em DEC-025.
- **Justificação:** veículo/consumo fiáveis são pré-condição dos custos; dependência externa (mapa/fonte) não pode bloquear a fundação.
- **Estado:** CONFIRMADO por delegação. **Afeta:** roadmap (Volume IX).

### DEC-022 — Mapas, rotas e combustível: adaptadores + fallback manual/manual rotulado (ENT-108)

- **Decisão delegada:** arquitetura por adaptadores independentes de fornecedor. Candidatos a validar em spike: MapLibre (build de desenvolvimento Expo, não Expo Go) + tiles OSM; OpenRouteService para routing/geocoding. Sem chave/custo/licença aprovados, o MVP usa introdução manual de locais e distância declarada rotulada como estimativa do utilizador.
- **Combustível:** investigar fonte oficial PT (DGEG: acesso, formato, licença, frequência) como primeira tarefa de integração; existindo adaptador viável, é a fonte. Sem fonte legal automatizável aprovada, usar seed **DEMO** explicitamente rotulado na UI e no relatório — nunca apresentado como preço real. Outros países: um adaptador por país, pós-MVP.
- **Estado:** CONFIRMADO por delegação (estratégia); fornecedores concretos PROPOSTA até spike.

### DEC-023 — Stack e publicação (ENT-109)

- **Decisão delegada:** aprovar como base a PROP-001 simplificada — monorepo pnpm (`apps/mobile`, `apps/backend`, `apps/admin`, `packages/shared-*`), Expo+TS, NestJS+TS, PostgreSQL+PostGIS+Prisma (SQL bruto onde PostGIS/Prisma falhar), monolito modular. Versões validadas em spike inicial, sem fixação prévia.
- **Publicação:** **não** é objetivo da entrega PAP salvo exigência do orientador/escola (a confirmar); entrega por builds de demonstração (Expo dev/emulador/dispositivo). Lojas = FUTURO.
- **Estado:** CONFIRMADO por delegação (base); pormenores de versão PROPOSTA até spike.

### DEC-024 — Admin: dois papéis e mascaramento por omissão (ENT-110)

- **Decisão delegada:** papéis `ADMIN` e `SUPORTE`. ADMIN: suspender/reativar, gerir papéis, moderação, auditoria. SUPORTE: pesquisa mascarada (e-mail/nome parcialmente ocultos), estado de conta, denúncias/reportes e contexto operacional mínimo; sem suspender, sem localização exata, sem detalhe financeiro, sem mensagens (inexistentes no MVP). Ações sensíveis exigem justificação e ficam em `AUDIT_LOGS`.
- **Estado:** CONFIRMADO por delegação. **Afeta:** RF-ADM, Volume VIII/XI.

### DEC-025 — RoadWatch MVP-lite: governação (ENT-102a)

- **Decisão delegada:** reportam utilizadores registados; tipos MVP = obstrução, acidente, obra, corte, trânsito intenso, perigo. Qualquer utilizador registado pode confirmar («continua ativo») ou indicar resolução; o estado «resolvido» ocorre por ação do autor, de moderador, ou após 3 indicações de resolução de utilizadores distintos (sem auto-confirmação do autor). Validade por tipo (trânsito 4h; acidente/corte 12h; obstrução/obra/perigo 24h) com expiração automática. Moderação reativa (denúncia + remoção por SUPORTE/ADMIN) com auditoria. Identidade do autor não é exibida publicamente (minimização, RN44).
- **Estado:** CONFIRMADO por delegação. **Afeta:** RF-RDW, RN-RDW, testes.

### DEC-026 — Social, avaliações, recorrências: FUTURO documentado (ENT-105a/b)

- **Decisão delegada:** amigos/grupos/convites/votação/chat, avaliações (B17/B18) e recorrências (B21) ficam **FUTURO** — documentados no Volume XIII, sem implementação, sem tabelas no MVP e sem tarefas no roadmap. Rationale: confiança/reputação e comunicação exigem moderação contínua incompatível com o faseamento da PAP.
- **Estado:** CONFIRMADO por delegação.

### DEC-027 — Portagens e condutor na divisão (ENT-107a/b)

- **Decisão delegada:** condutor incluído na divisão por omissão, configurável na criação da viagem e **imutável após a primeira reserva aceite**. Portagens atribuídas por troço a quem está a bordo nesse troço; portagem sem troço atribuível é rateada proporcionalmente ao total de km-participante.
- **Estado:** CONFIRMADO por delegação. **Afeta:** RF-CST (fórmulas no Volume III).

### DEC-028 — Composição do MVP (ETAPA C, baseline v1.0)

- **Decisão delegada:** MVP demonstrável ponta-a-ponta = auth/perfil/i18n, MyGarage (veículos próprios/emprestados, abastecimentos, consumo, despesas, manutenção/documentos PT, lembretes), FuelFinder/Mapa (adaptador ou DEMO rotulado, filtros, favoritos, cache/stale), CarPool público (criar/pesquisar/reservar/aceitar/cancelar/recorrência fora), custos por troços + registo de pagamentos dual/parciais/PDF, DriveSmart essencial, RoadWatch MVP-lite, notificações essenciais, admin mínimo (2 papéis), histórico/exportação, testes dos fluxos críticos. Tudo o resto = SHOULD/COULD da versão PAP ou FUTURO (Volume II).
- **Estado:** CONFIRMADO por delegação, **sujeito a revisão pelo orientador** quando indicado (CON-12).

### DEC-029 — Contagem canónica A–H = 121 (CON-01)

- **Decisão delegada:** os intervalos do MS são a verdade de contagem (121 IDs A–H; 136 com I). O «105» do MS §0/§3 é erro corrigido por esta decisão. Duplicados mantêm-se como aliases (DEC-012), sem reduzir a contagem-fonte.
- **Estado:** CONFIRMADO por delegação.

### DEC-030 — Defaults funcionais do Lote 2

- **Decisão delegada:** adotar as recomendações provisórias do Lote 2 de `03` (elegibilidade, convites FUTURO, expiração de pedidos, capacidade por troço, prioridade explicável, motivo de cancelamento obrigatório, ficha de veículo emprestado conversível, consumo full-to-full preferencial, documentos PT configuráveis, regras DriveSmart transparentes, canais de notificação por categoria, MVP funcional PT com arquitetura multi-país, retenção mínima com validação jurídica) conforme especificadas nos Volumes II–VIII e XIII.
- **Estado:** CONFIRMADO por delegação como baseline v1.0; pontos jurídicos e de calendário continuam PENDENTE de orientador/validação legal.

### DEC-031 — Fonte de preços PT: adaptador DGEG como primário (PLA-007)

- **Decisão:** `DgegFuelSource` é a fonte primária PT do MVP. Probes de 11/12/2026 confirmaram endpoints JSON sem chave (`PesquisarPostos`, `GetDadosPosto`, taxonomias) e o aviso oficial permite reutilização gratuita identificando a DGEG, a data-hora de atualização e reprodução fiel. Condições: atribuição na UI/API, uso não comercial na PAP, e-mail de confirmação para precoscombustiveis@dgeg.gov.pt antes da submissão (FUEL-001.0); parser validado em `spikes/dgeg` (5/5 testes).
- **Estado:** CONFIRMADO (investigação documental + probe). Detalhe: `06_FASE0_Investigacao_FONTES_E_SPIKES.md` §2.

### DEC-032 — Mapa/routing: MapLibre (dev build) + OpenRouteService candidato (PLA-008/009)

- **Decisão:** mapa com MapLibre React Native em Expo **dev build** (nunca Expo Go; plugin + rebuild, conforme doc. oficial); routing/geocoding candidato OpenRouteService com chave só no servidor, quotas reconfirmadas no registo. Tiles/estilo: escolher fonte conforme Tile Usage Policy da OSM com atribuição visível. Sem chave/routing: fallback manual rotulado.
- **Estado:** CONFIRMADO (estratégia); execução do spike PLA-009 PENDENTE de ambiente.

### DEC-033 — Prisma/PostGIS por geração: testar extensão ORM 8, fallback SQL (PLA-010)

- **Decisão:** a investigação de 11/12/2026 encontrou extensão PostGIS documentada para Prisma ORM 8 (`postgis.Geometry(4326)`, GeoJSON, GIST) e páginas antigas sem suporte geográfico — a escolha depende da geração fixada ao criar o projeto. Spike com Docker decide: extensão da geração atual **ou** fallback `Unsupported`/SQL bruto. Transações `FOR UPDATE` sempre em SQL parametrizado.
- **Estado:** CONFIRMADO (estratégia de spike); execução PENDENTE de Docker (ausente nesta máquina em 11/12/2026).

### DEC-034 — Marco de 15 de fevereiro de 2027: primeira apresentação (calendário)

- **Decisão do utilizador (11/12/2026):** primeira apresentação da PAP a **15/02/2027**. Plano inverso em `07_CALENDARIO_ATE_15_FEVEREIRO.md`: mínimo demonstrável (auth, MyGarage/consumo, FuelFinder DGEG real, CarPool+custos+pagamento ponta-a-ponta) com ordem de corte explícita e congelamento de funcionalidades a 10/02.
- **Estado:** CONFIRMADO. Substitui a ausência de datas do roadmap (mantém-se a estimativa relativa; ajusta-se com o orientador quando for conhecido).

### DEC-035 — Resultados de execução dos spikes PLA-009/010 (11/12/2026)

- **PLA-010 validada:** PostGIS (`geography`, `ST_DWithin`) + `FOR UPDATE` + `UPDATE` guardado provados em execução real (`spikes/postgis`, 5 PASS; imagem oficial sem manifest arm64 → emulação amd64 em Apple Silicon). Valida a estratégia RN-RID-02 em SQL; Prisma decide-se em INF-003.
- **PLA-009 parcial:** Expo SDK 58.1.2 + MapLibre RN 11.5.2 em dev build: plugin/`tsc`/`pod install` e compilação dos Pods MapLibre OK; build iOS completo bloqueado por incompatibilidade `expo-modules-jsi` (Swift 6, *sending 'slot'*) com Xcode 26.3 — alheia ao MapLibre. Scaffold regista combinação SDK/Xcode suportada e reexecuta o spike quando alinhar (ou Android).
- **Estado:** CONFIRMADO como evidência de execução. Detalhe: `06_FASE0_…` §7.

### DEC-036 — Implementação INF-003: Prisma 6.19.3 estável + PostGIS por SQL (trigger/GIST)

- **Decisão de implementação (11/12/2026):** fixado **Prisma 6.19.3** (versão estável; a geração 8 RC foi rejeitada por estabilidade). A geografia usa o caminho previsto em DEC-033 para a geração atual: colunas `latitude/longitude` decimais escritas pelo ORM + coluna `geography(Point,4326)` `Unsupported` mantida por **trigger** da BD e índice **GIST modelado no schema** (`@@index(..., type: Gist)`), com pesquisas `ST_DWithin`/`ST_Distance` em SQL parametrizado via `$queryRaw`. A migração `fuel_stations` cria a extensão PostGIS (replay do shadow DB); uma migração inicial foi emendada antes de qualquer uso partilhado e a BD local foi resetada nesse momento (sem dados de valor).
- **Estado:** CONFIRMADO como implementação; rever geração Prisma se a extensão ORM PostGIS estabilizar. **Afeta:** INF-003, FUEL-001/002, módulos geográficos futuros.

### DEC-037 — Política de palavra-passe do MVP: mínimo de 12 caracteres

- **Decisão de implementação (11/12/2026):** mínimo de **12 caracteres** (máx. 128), Argon2id, validado em `@chula/shared-validation` e reaplicado no servidor. Sem classes obrigatórias (comprimento + gestor de senhas é a prática atual).
- **Estado:** PROPOSTA operacional até validação do orientador/escola (Volume VIII); se a escola fixar outra política, muda-se uma constante (`PASSWORD_MIN_LENGTH`). **Afeta:** RF-AUT, testes TU-01.

### DEC-038 — Registo anti-enumeração e sessões com rotação de refresh (S1)

- **Decisão de implementação (11/12/2026):** `POST /auth/register` devolve **sempre 202 `{status: VERIFICATION_SENT}`** (conta nova ou duplicada; duplicada não cria conta nem envia e-mail). Access token curto (15 min) + refresh opaco com **hash SHA-256 em BD**, famílias com rotação a cada uso; reutilização de refresh revoga a família inteira (validação e2e executada). Login de conta não verificada devolve 403 `EMAIL_NOT_VERIFIED`.
- **Estado:** CONFIRMADO como implementação S1 (alinhado com Volume VII/VIII). **Afeta:** RF-AUT, DEC-024 (admin futuro usa a mesma base de sessões).

### DEC-039 — FuelFinder MVP: adaptador DGEG com timeout alargado, sync limitada e frescura 26 h

- **Decisão de implementação (11/12/2026):** timeout HTTP de **30 s com uma repetição** (a DGEG demorou >10 s em páginas grandes ao vivo; observado e corrigido no primeiro sync real). Sincronização limitada por configuração (`FUEL_SYNC_MAX_PAGES=3`, `FUEL_SYNC_PAGE_SIZE=50` por omissão; combustível mapeado pela taxonomia ao vivo: Gasóleo simples, Gasolina simples 95, Gasolina 98, GPL Auto). Preço é «atual» se a data da fonte tiver <26 h, «antigo» depois, DEMO rotulado pela origem. Endpoints de postos exigem autenticação (app fechada a contas registadas). Evidência ao vivo: sync de 11/12/2026 inseriu **409 estações / 600 preços DGEG** e a segunda corrida provou idempotência (150 preços GPL inalterados).
- **Estado:** CONFIRMADO como implementação FUEL-001/002/003; **FUEL-001.0 (e-mail `precoscombustiveis@dgeg.gov.pt`) continua PENDENTE** antes da submissão. **Afeta:** RF-FUEL-001…005.

### DEC-040 — CarPool MVP: distâncias declaradas até ligar routing; PDF/notificações pendentes

- **Decisão de implementação (11/12/2026):** na criação de viagens só se aceitam distâncias `declared` rotuladas (o enum guarda `routing` para quando a chave OpenRouteService existir — DEC-032 — sem inventar tempos). Portagens globais vivem como pressuposto na viagem e são rateadas por km-participante ponderado por lugares; método `equal` divide por participante (reserva = 1 unidade, independentemente dos lugares). Resíduo de arredondamento vai para o condutor, ou para o maior passageiro se o condutor estiver excluído (RN-CST-06). Aceitação é transacional com `SELECT … FOR UPDATE` e capacidade por troço; idempotência obrigatória em aceitar/declarar/confirmar (janela MVP registada em `IdempotencyService`). Cancelar a viagem cria versão final de custos com as quotas à data; versões antigas nunca são alteradas.
- **Pendente explícito (não fake):** resumo PDF (RF-PAG-006) e notificações de cancelamento/aceite ficam para as fatias próprias; nenhum PDF é gerado nem notificação é simulada nesta fatia.
- **Estado:** CONFIRMADO como implementação S3/S4 (validado por e2e com concorrência real: exatamente 1 aceite em 2 paralelos pelo último lugar). **Afeta:** RF-RID/CST/PAG, TC-RID-01…04, TC-CST-01…03, TC-PAG-01…04.

### DEC-041 — Notificações essenciais: inbox PT-first, push só registado

- **Decisão de implementação (11/12/2026):** inbox interno com título/corpo em PT (MVP funcional PT, DEC-030) gerado nos eventos de reservas (pedido/aceite/recusa/cancelamento), cancelamento de viagem e pagamentos (declara/confirma/parcial/recusa). Preferências por categoria (`booking/payment/ride/road/system`) com canais e-mail/push; registo de push tokens implementado, **envio push pendente** de provedor/conta Expo configurada (não simulado).
- **Estado:** CONFIRMADO como implementação; envio push/e-mail transacional fica para a fatia de operação. **Afeta:** RF-NOT, eventos S3/S4/S5.

### DEC-042 — Extras do MVP: favoritos, alertas de preço, PDF mínimo e eliminação anonimizada

- **Decisão de implementação (11/12/2026):** favoritos (`station`/`ride`, únicos por utilizador+alvo, idempotentes); alertas de preço avaliados no fim de cada sync DGEG com throttle de 24h por alerta (notificação diz DEMO quando a fonte é DEMO); resumo PDF da viagem gerado no servidor com gerador texto próprio sem dependência nova (PDF 1.4, uma ou mais páginas, só participantes — passageiro só vê a própria quota/pagamentos); exportação JSON dos próprios dados sem hash de palavra-passe; eliminação com confirmação `password + "ELIMINAR"` que revoga sessões e anonimiza conta/perfil/foto/matrículas/moradas exatas, preservando apenas eventos financeiros por ID até validação jurídica (Volume VIII).
- **Estado:** CONFIRMADO como implementação S6 (validado por e2e: favoritos, throttle de alerta, %PDF, exportação e anonimização). **Afeta:** RF-FUEL-006/007, RF-RID-011, RF-PAG-006, RF-GEN-005/RF-AUT-009.

### DEC-043 — Fecho funcional S7: envios, jobs, fotos, routing pronto-a-ligar, backup e Git

- **Decisão de implementação (11/12/2026):** notificações passam a despachar e-mail (SMTP, best-effort) e push Expo HTTP best-effort respeitando preferências (tokens `DeviceNotRegistered` desativados); jobs em-processo com `unref` fora de teste (sync DGEG a cada `FUEL_SYNC_INTERVAL_MINUTES`, varredura RoadWatch 5 min) — em produção partilhada preferir cron externo de 1 instância. Fotos de perfil/veículo por upload validado por magic bytes (JPEG/PNG/WebP, máx. 5 MB), servidas só ao dono. Adaptador OpenRouteService completo (routing por troço + geocoding) com chave só no servidor: **sem chave devolve 503 explicado** e viagens mantêm distâncias declaradas, sem inventar tempos. GPS web via `navigator.geolocation` e direções para mapas externos nos postos. Backup/restore local por script + runbook em `08_OPERACAO_E_RUNBOOK.md`; repositório Git inicializado localmente (segredos/uploads/backups ignorados).
- **Estado:** CONFIRMADO como implementação S7 (validado: 40 e2e + unitários + lint/builds verdes; backup real executado). **Afeta:** RF-NOT-002, RF-FUEL-002, RF-GAR (foto), RF-RID-002, INF-010/ADM-007.

### DEC-044 — Staging/demo por Docker: imagens backend/admin e compose isolado

- **Decisão de implementação (14/12/2026):** imagens multi-stage a partir da raiz do monorepo (instala workspace, constrói pacotes partilhados + app; runtime executa `prisma migrate deploy` e a API; admin servido por nginx com proxy `/api/` para o backend, sem CORS). `infra/docker-compose.prod.yml` levanta BD PostGIS isolada (volume próprio, sem porta do host), Mailpit, backend em **:3001** e admin em **:8080**; segredo JWT obrigatório por variável de ambiente. Smoke-test real executado: migrações aplicadas a BD vazia, `/api/v1/health` ok direto e via proxy nginx, seed DEMO + login `demo@chula.local` funcionais dentro da imagem.
- **Estado:** CONFIRMADO como implementação INF-008 (preparação); hosting público e custos continuam decisão PEND-03 do utilizador/escola. **Afeta:** INF-008, demo de 15/02/2027.

### DEC-045 — ORS ligado na nova base HeiGIT; data do relatório final não definida

- **Decisão/implementação (14/12/2026):** chave OpenRouteService fornecida pelo utilizador e gravada só em `apps/backend/.env` (gitignored, nunca versionada). A HeiGIT desligou `api.openrouteservice.org` (410 desde 25/11/2026): a base por omissão passou para `https://api.heigit.org/openrouteservice`. **Directions validado ao vivo:** viagem Porto→Lisboa criada via API com `distanceSource=routing` = **313,38 km** calculados pelo fornecedor. O geocoding por texto devolve 404 nesse host à data da verificação (várias variantes provadas), por isso `/geo/search` responde 502 explicado e o fluxo principal usa rótulos manuais/coordenadas — nada é inventado.
- **Data do relatório final: NÃO DEFINIDA**, por decisão expressa do utilizador (14/12/2026). Não confundir com a primeira apresentação de 15/02/2027 (DEC-034), que se mantém.
- **Segurança:** a chave foi partilhada em chat em 14/12/2026; recomenda-se gerar uma chave nova no dashboard ORS e substituí-la no `.env` local (sem a partilhar). A chave atual funciona, mas deve ser tratada como exposta.
- **Estado:** CONFIRMADO como implementação (directions) + decisão do utilizador (data). **Afeta:** RF-RID-002, RF-FUEL (geocoding), PEND-01.

### DEC-046 — Modernização: password de 8 + comuns, matrícula XX-XX-XX, abastecimento→despesa 1:1

- **Decisão de implementação (14/12/2026, missão de modernização):** política de palavra-passe alinhada pelo brief do utilizador — mínimo **8 caracteres** (máx. 128), sem classes obrigatórias, rejeição de passwords comuns/previsíveis, Argon2id, indicador de força 0–3 e mostrar/ocultar no mobile; token de e-mail anterior é invalidado ao gerar um novo do mesmo tipo. Matrículas normalizadas para **XX-XX-XX** no Zod/servidor e formatadas em direto no formulário. Abastecimentos aceitam **2 de 3 valores** (total/preço/litros) e criam **automaticamente a despesa de combustível 1:1 na mesma transação** (FK única `refuelling_id` + backfill idempotente); correções propagam para a despesa, DELETE do abastecimento remove a despesa, e a despesa ligada não é editável à mão (409). O dashboard conta despesas manuais e abastecimentos em campos separados para nunca duplicar totais (semântica documentada no serviço).
- **Estado:** CONFIRMADO como implementação (testes unitários + e2e da ligação); substitui o mínimo de 12 da DEC-037 a pedido do utilizador. **Afeta:** RF-AUT-001/009, RF-GAR-001, RF-REF-001/002, RF-CST (base).

### DEC-047 — Mapa de postos, navegação por tabs, dashboard e paleta neutra

- **Decisão de implementação (14/12/2026):** página **Mapa de postos** (`/map`) com MapLibre GL na web — estilo **CARTO Positron** por defeito (o demo do MapLibre só cobre lon 11–12°E e o OpenFreeMap bloqueia CORS em localhost; verificado no browser), worker publicado em `public/` com `setWorkerUrl` (o Metro dev/export não o resolve sozinho), marcadores com preço/frescura, popup, enquadramento de resultados, ponto do utilizador, “pesquisar nesta área” e registo de abastecimento pré-preenchido a partir do posto. No nativo mantém-se stub honesto até haver dev build (DEC-035). Navegação: **barra inferior** (Início/Boleias/Mapa/Despesas/Garagem) montada no layout sem mudar rotas; página dedicada de Despesas com comparação entre meses; home como dashboard (saudação, mês, veículo principal, último abastecimento, próximas boleias, notificações, atalhos) mantendo perfil/definições/sessões. Paleta: **cinzentos slate + azul claro `#2563EB`** (escuro `#60A5FA`) nos tokens, admin e `app.json`.
- **Estado:** CONFIRMADO como implementação (verificado visualmente no browser: tiles+labels+atribuição, 0 erros de consola na exportação). **Afeta:** RF-FUEL-001…005, RF-GEN-001/002, UX.

---

## Propostas registadas (não aprovadas)

| ID | Proposta | Alternativas | Estado |
|---|---|---|---|
| PROP-001 | Stack PM §5 (Expo/NestJS/PostgreSQL+PostGIS/Prisma/React+Vite; monorepo pnpm; monólito modular) | Repos separados; outro ORM por causa de PostGIS | PROPOSTA — validar versões/compatibilidade (ENT-109) |
| PROP-002 | MapLibre + OpenRouteService (a avaliar) | Google/Mapbox; só mapa sem routing | PROPOSTA (ENT-108) |
| PROP-003 | Adaptador de fonte de preços por país (PT: DGEG a investigar) + seed DEMO rotulado se inviável | Assumir API pública (rejeitado por DEC-007) | PROPOSTA (ENT-108) |
| PROP-004 | MoSCoW MS §16 e fases F1–F10 | Fases PM 0–14 | PROPOSTA — harmonizar (CON-10) |
| PROP-005 | Prioridade de pedidos explicável (PM §4.3) com pesos por definir | Ordem de chegada apenas | PROPOSTA (ENT-205) |
| PROP-006 | DriveSmart por regras transparentes, sem IA avançada | Estatísticas descritivas apenas | PROPOSTA (PM §4.9) |
| PROP-007 | Passageiro declara pago → condutor confirma (MS RN25) | Só condutor regista; registo unilateral | PROPOSTA/PENDENTE (ENT-106) |

## Modelo de entrada para futuras decisões

Copiar por cada decisão nova: `DEC-0NN | Data | Tema | Problema | Alternativas | Decisão | Justificação | Impacto técnico | Impacto funcional | Estado | Funcionalidades afetadas (IDs)`.
