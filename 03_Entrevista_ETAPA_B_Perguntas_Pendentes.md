# ETAPA B — Entrevista: Perguntas Pendentes

Responder por lote e prioridade (PM §3.2). **Só o Lote 1 bloqueia o fecho da especificação.**
Para cada pergunta: problema, alternativas, recomendação fundamentada e consequências.
Escrever a decisão na linha «Decisão do utilizador» — será transcrita para `02_Registo_de_Decisoes.md`.

## Respostas já registadas (11/12/2026) — Lote 1 parcial

| Pergunta | Resposta do utilizador | Registo |
|---|---|---|
| ENT-101 Hierarquia PM × MS | **Harmonizar caso a caso** | DEC-015 |
| ENT-102 RoadWatch | **Entrar no MVP** | DEC-016 |
| ENT-103 MVP | **MVP faseado** (núcleo primeiro) | DEC-017 |
| ENT-105 Social/chat | **Sem camada social no MVP** — só CarPool público | DEC-018 |
| ENT-106 Pagamentos | **Passageiro declara → condutor confirma** | DEC-019 |
| ENT-107 Custos | **Proporcional por troços**, alternativas igual/personalizada | DEC-020 |

Restam do Lote 1: ENT-104 (peso CarPool), ENT-108 (mapas/fonte), ENT-109 (stack/publicação), ENT-110 (admin), mais as sub-decisões ENT-102a/105a/105b/107a/107b abaixo. As linhas «aguarda resposta» nas perguntas respondidas ficam substituídas por esta tabela.

**Resolução por delegação (11/12/2026):** o utilizador autorizou a opção mais simples e profissional. ENT-104→DEC-021, ENT-108→DEC-022, ENT-109→DEC-023, ENT-110→DEC-024, ENT-102a→DEC-025, ENT-105a/b→DEC-026, ENT-107a/b→DEC-027; MVP→DEC-028; contagem→DEC-029; Lote 2→DEC-030. Lote 1 encerrado; pendências reais apenas juridicas/de calendário/spikes (Volume XIII).

---

# LOTE 1 — Decisões bloqueantes (responder primeiro)

## ENT-101 — Qual fonte prevalece quando PM e MS divergem?

- **Problema:** o Prompt Mestre e o PDF divergem em RoadWatch, chat, grupos e âmbito (CON-02…CON-06).
- **A.** PM prevalece; MS fornece IDs A–H e regras RN01–RN44, salvo conflito registado.
- **B.** MS prevalece; PM é apenas instrução de processo/documentação.
- **C.** Harmonizar caso a caso, com aprovação explícita em cada divergência.
- **Recomendação:** **A**, com registo de conflitos em `05` e ratificação das exceções críticas (ENT-102/105). A opção B perderia grupos/votação/amigos detalhados no PM; a C é a mais segura mas a mais lenta.
- **Consequências:** A fixa RoadWatch fora e suspende chat/avaliações/recorrências como «selecionado» até ENT-105; B obriga a reescrever PM §4.2–4.3.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]`

## ENT-102 — RoadWatch entra na entrega da PAP?

- **A.** Fora do código/MVP; apenas capítulo de evolução futura (PM §4.14).
- **B.** Protótipo descartável «COULD» apenas se o núcleo estiver concluído e testado.
- **C.** Módulo do MVP.
- **Recomendação:** **A.** Moderação, expiração, abuso de reportes e risco de interação a conduzir são um segundo produto dentro do produto; ameaçam o núcleo demonstrável.
- **Consequências:** C exige papéis de moderação, anti-abuso e testes próprios e adia CarPool/MyGarage; B só é aceitável com critério de saída objetivo.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]`

## ENT-103 — O que é o MVP e o que é a «versão completa da PAP»?

- **Problema:** MS diz «A–H selecionados no âmbito desejado, nem tudo obrigatório no MVP» (MS §0) e propõe um MoSCoW (MS §16); o PM pede distinguir MVP / versão PAP / futuro (PM §12.4).
- **A.** MVP = núcleo ponta-a-ponta demonstrável (proposta detalhada na ETAPA C, para aprovação); restante A–H como SHOULD/COULD documentado e implementado por fases.
- **B.** As 121 funcionalidades A–H (± grupos PM) são todas obrigatórias na entrega.
- **C.** Protótipo de UI com dados simulados, sem backend completo.
- **Recomendação:** **A.** B é matematicamente o âmbito desejado, não um plano exequível sem calendário/equipa conhecidos (CON-12); C compromete CarPool (concorrência no servidor) e pagamentos auditáveis.
- **Consequências:** a opção redefine MoSCoW, roadmap e defesa; B exige estimativa credível e cortes explícitos.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]`

## ENT-104 — Qual o peso do CarPool no caminho crítico?

- MS lista como pendente «importância/peso do CarPool» (MS §20).
- **A.** CarPool é módulo central, ao mesmo nível de MyGarage.
- **B.** Todos os módulos têm igual prioridade; ordem imposta pelas dependências técnicas.
- **C.** MyGarage/FuelFinder primeiro; CarPool depois.
- **Recomendação:** **A com B nas dependências** — fundação (auth/DB) e MyGarage desbloqueiam veículo/consumo necessários ao custo da viagem; CarPool entra logo a seguir com prioridade de teste máxima (lotação, cancelamento, custos).
- **Consequências:** C atrasa a funcionalidade mais distintiva; A pura tenta CarPool antes de existir veículo/consumo fiáveis.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]`

## ENT-105 — Amigos, grupos, votação, chat, avaliações e recorrências: o que entra no MVP?

- **Problema:** PM detalha amigos/grupos/convites/votação (§4.2–4.3) e adverte para não inventar comunicação não aprovada; MS seleciona chat (B19), avaliações (B17/B18) e recorrências (B21) sem amigos/grupos (CON-03…CON-05).
- **A.** MVP: amigos + grupos + convites + votação indicativa + histórico do grupo. Chat (por viagem/grupo) = COULD pós-MVP. Avaliações = SHOULD. Recorrências = COULD.
- **B.** Tudo no MVP, incluindo chat em tempo (quase) real.
- **C.** Só grupos básicos de organização; sem votação, chat, avaliações nem recorrências no MVP.
- **D.** Sem camada social: apenas CarPool público (MS original sem PM §4.2).
- **Recomendação:** **A.** «Grupos funcionam como conversa de grupo» (PM §4.2) lê-se como superfície de organização/partilha, não necessariamente chat técnico; chat impõe tempo-real, moderação, retenção e o regime de acesso do admin (DEC-008).
- **Consequências:** B multiplica testes de segurança/retenção de mensagens; D invalida PM §4.2–4.3 e viagens privadas de grupo.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]`
  - sub-decisões se A/C: chat por viagem, por grupo ou nenhum? `[ ]` · avaliações anónimas/visíveis? `[ ]` · recorrência = modelo ou cópia de viagens? `[ ]`

## ENT-106 — Fluxo de pagamento: quem declara, quem confirma, como tratam parciais/correções?

- **Estado atual:** MS RN25 «passageiro declarar + condutor confirmar é recomendado mas pendente»; PM §4.5 define campos/estados sem fixar atores.
- **A.** Passageiro declara «paguei» (método/valor/data) → condutor confirma, rejeita ou regista parcial → correções auditadas por ambos conforme papel.
- **B.** Só o condutor regista (quem pagou/quanto falta); passageiro apenas consulta.
- **C.** Registo unilateral de qualquer parte vale como «pago»; o outro só pode contestar/corrigir.
- **Recomendação:** **A**, com máquina de estados mínima: `pendente → declarado → confirmado | parcial(mente pago) → pago`, mais `cancelado` e `em correção/sob análise` apenas se aprovados. Coincide com RN25 e com os campos do PM (responsável pelo registo ≠ responsável pela confirmação).
- **Consequências:** B simplifica mas o passageiro não prova o pagamento combinado fora da app; C gera disputas sem confirmação. Todas exigem auditoria (RN24) e resumo PDF.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]`

## ENT-107 — Divisão de custos: condutor incluído? proporcional, igual ou preço fixo?

- **Problema:** B05 anuncia «preço/passageiro»; PM §4.4 quer cálculo proporcional recomendado (igual/personalizada permitidas) e proíbe presumir se o condutor paga a quota.
- **A.** Valor único calculado: proporcional à distância em cada troço (combustível+portagens do troço), condutor contado como ocupante; viagens multi-paragem atribuem custos por segmento. Igual/personalizada como alternativas na criação. B05 passa a ser o **resultado**/override auditado, não uma segunda verdade.
- **B.** Preço fixo por passageiro definido pelo condutor; cálculo apenas estimativo informativo.
- **C.** Igualitário entre passageiros, condutor excluído da divisão.
- **Recomendação:** **A**, com flag «condutor incluído» configurável **antes** das reservas e registada na viagem; fórmula e pressupostos sempre mostrados (MS §7). Desistência: grupo decide absorver/redistribuir e o sistema recalcula preservando histórico (PM §4.4).
- **Consequências:** B reintroduz cálculo manual que o PM quer evitar; C penaliza troços curtos em viagens com paragens. A exige modelo de troços/RIDE_STOPS desde o ERD.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]` · condutor incluído por defeito? `[sim/não]` · portagens incluídas na proporcionalidade por troço? `[sim/não]`

## ENT-108 — Mapas/rotas/geocoding e fonte de combustível (PT e Europa)

- **Problema:** B22/B24/D11 (percurso, compatibilidade, postos na rota) e todo o FuelFinder dependem de fornecedores não validados (PM §4.8/§5; MS §9/§12).
- **A.** Investigar MapLibre + OpenRouteService (e alternativas oficiais) e DGEG (acesso/ficheiro/API, licença, formato, frequência, cobertura, quotas); adaptador independente de fornecedor; sem fonte legal viável → seed **DEMO rotulado** em desenvolvimento/demonstração, com fonte/data/indisponibilidade na UI.
- **B.** Adotar desde já um fornecedor comercial (ex.: Google/Mapbox) assumindo custo/licença.
- **C.** MVP sem routing: introdução manual de locais/distância declarada rotulada como estimativa do utilizador.
- **Recomendação:** **A**, com C como fallback funcional já previsto no ERD (distância declarada). B só após tabela de custo/licença/quota aprovada.
- **Consequências:** afeta compatibilidade Expo do MapLibre, tarefas de integração, testes com/sem rede e a honestidade da defesa da PAP.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]` · seed DEMO aceitável na entrega final se não houver fonte validada? `[sim/não]`

## ENT-109 — Stack, monorepo e publicação nas lojas

- **A.** Aprovar a PROP-001 do PM §5 como base, validando versões na implementação (sem fixar versões agora).
- **B.** Repositórios separados mobile/backend/admin, sem pacotes partilhados.
- **C.** Outra stack a indicar.
- **Recomendação:** **A** — tipos/validação partilhados reduzem divergência mobile⇄API⇄admin; monólito modular NestJS, não microserviços (PM §5).
- **Sub-pergunta:** a PAP exige publicação em lojas, distribuição interna (ex.: APK/Expo), ou demonstração em emulador/dispositivo? `[ por responder — depende do orientador/escola ]`
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]`

## ENT-110 — Matriz de acessos do admin e do suporte

- **Problema:** G04 «detalhes do utilizador» colide com DEC-008 se não houver matriz role×dados.
- **A.** Papéis mínimos (ex.: suporte, moderação, administração) com dados mascarados por omissão; contacto/identificadores só com justificação registada e auditada; sem mensagens privadas nem localização exata por omissão.
- **B.** Um único papel admin com acesso operacional amplo registado em log.
- **Recomendação:** **A** (PM §4.12). B é mais simples de implementar mas enfraquece uma decisão confirmada.
- **Consequências:** define endpoints admin, testes de permissão e textos de suporte sem exposição de dados.
- Decisão do utilizador: `[ resolvido — ver tabela inicial e DEC ]` · papéis pretendidos: `[ suporte / moderação / admin / outro ]`

---

# Sub-decisões criadas pelas respostas do Lote 1

| ID | Pergunta | Porque é necessária | Recomendação provisória |
|---|---|---|---|
| ENT-102a | RoadWatch no MVP: quem pode reportar/confirmar/resolver? Tipos iniciais obrigatórios? Validade/expiração por tipo? Moderação preventiva ou reativa? Reporte anónimo/pseudónimo? | DEC-016 promove I01–I15; sem isto não há RF, ERD nem testes exequíveis | Reporte por utilizadores registados; confirmação por outros utilizadores; expiração por tipo; moderação reativa com denúncias + auditoria; identidade minimizada (RN44) |
| ENT-105a | Amigos/grupos/votação/chat fora do MVP: ficam como FUTURO documentado ou FORA DO ÂMBITO da PAP? | DEC-018 retira o módulo 2 do PM §2.2 do MVP; a classificação muda volumes, ERD e defesa | FUTURO documentado (sem tarefas de implementação), se o utilizador quiser preservar a visão PM |
| ENT-105b | Avaliações (B17/B18) e recorrências (B21): fora por serem «sociais» ou recuperáveis como CarPool não-social? | A pergunta ENT-105 agrupou seis conceitos; a resposta D pode não pretender excluir confiança/recorrência | Esclarecer separadamente; sem resposta, ficam fora do MVP |
| ENT-107a | «Condutor incluído na divisão»: valor por omissão (incluído/excluído)? Pode mudar depois das reservas? | DEC-020 aprovou configurabilidade antes das reservas, não o valor por omissão | Por defeito «incluído» como ocupante, configurável na criação, imutável após primeira reserva aceite |
| ENT-107b | Portagens na proporcionalidade: custo do troço de cada participante ou rateio global? | Viagens com paragens e portagens localizadas | Portagem atribuída a quem está a bordo no troço onde é paga |

# LOTE 2 — Responder na ETAPA C (bloqueia requisitos detalhados dos módulos)

| ID | Pergunta | Recomendação provisória |
|---|---|---|
| ENT-201 | Elegibilidade de conta: idade mínima? Carta de condução para criar viagens? Verificação de e-mail obrigatória antes de quê? Login social? | E-mail verificado para publicar/reservar; conduzir ≠ ter conta (passageiros sem carta são legítimos) |
| ENT-202 | Governação de grupos: quem convida/remove? Criador sai — transfere posse ou grupo termina? Expiração de convites? | Criador transfere ou dissolve com registo; convites com prazo configurável |
| ENT-203 | Votação: prazo, alteração de voto, quórum, resultado vinculativo? | Indicativa (PM §4.3), prazo definido pelo criador, alteração até fecho, decisão final registada pelo responsável |
| ENT-204 | Reservas: expiração de pedidos não aceites? Lista de espera? Lotação por troços em viagens com paragens? | Pedidos expiram; capacidade avaliada por segmento, não só total |
| ENT-205 | Prioridade de pedidos: pesos dos critérios (origem/destino/desvio/lugares), dados de localização usados, explicabilidade e revisão de injustiças? | Pesos aprovados e mostrados; ordem de chegada como desempate; nunca decisão automática |
| ENT-206 | Cancelamentos: prazo mínimo, categorias de motivo (texto livre obrigatório?), efeitos em avaliações/pagamentos? | Motivo obrigatório com categoria+texto opcional; aviso a todos; recálculo registado |
| ENT-207 | Viagens privadas de grupo aparecem na pesquisa pública? Quem vê pontos exatos de recolha? | Não aparecem; exato só a participantes aceites; público vê zona aproximada |
| ENT-208 | Veículo emprestado: ciclo de vida da ficha temporária, conversão para veículo próprio, destino dos históricos? Campos mínimos por tipo (ligeiro/moto/outro)? | Ficha descartável/convertível com confirmação; histórico preservado anonimizado se descartada |
| ENT-209 | MyGarage: campos obrigatórios por categoria (dia-a-dia/lazer)? Veículo principal vs. ativo? Quem pode gerir veículo partilhado do agregado? | Um principal; ativo muda por viagem; gestão por proprietário |
| ENT-210 | Consumo: método (depósitos completos?), quilómetros entre abastecimentos, tratamento de erros/fragmentos? | Método documentado; insuficiência de dados sinalizada, nunca inventada |
| ENT-211 | Manutenção/documentos: tipos por país no MVP (PT: IPO/IUC/seguro)? Lembrete por data, km ou ambos; sugestões editáveis? | MVP PT com tipos configuráveis; condutor pode antecipar/adiar sugestão |
| ENT-212 | DriveSmart: regras de recomendação iniciais e limiares (ex.: aumento de consumo)? Pontos/distintivos (F10) aprovados? | Regras transparentes com dados/resultado/poupança estimada/limitações; gamificação só se aprovada |
| ENT-213 | Notificações: canais por tipo (push/in-app/e-mail), valores por omissão, horários silenciosos? | Preferências por categoria; segurança da conta sempre ativa |
| ENT-214 | Retenção/eliminação/anonimização e exportação RGPD: prazos por categoria de dados? | Definir com validação jurídica; nunca retenção indefinida por omissão |
| ENT-215 | Internacionalização: moedas, unidades (km/milhas, L/mpg), formatos de data e fusos no MVP ou só arquitetura? | Arquitetura multi-país; regras PT funcionais no MVP |
| ENT-216 | Alertas de preço (D12): limiar absoluto/percentual, frequência, canal? Postos na rota (D11) por corredor ou desvio máximo? | Limiar pelo utilizador; desvio máximo configurável |

# LOTE 3 — Responder durante a ETAPA D (não bloqueia a estrutura)

- Textos legais (termos/privacidade), ajuda/FAQ (H07–H09) e políticas de moderação/denúncias (G08–G10).
- Pesos finais do algoritmo de prioridade, limiares DriveSmart e templates PDF/CSV por módulo.
- Metas quantitativas não-funcionais (tempos de resposta, tamanhos, dispositivos suportados) — MS RNF05 «metas a definir».
- Dados de demonstração/seed e guião de demonstração para a defesa.

> Nenhuma resposta é presumida. Se o utilizador não souber responder, regista-se a recomendação como **PROPOSTA** e aguarda-se aprovação (PM §3.2, passo 6).
