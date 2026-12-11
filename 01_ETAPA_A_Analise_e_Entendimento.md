# ETAPA A — Análise e Entendimento do Projeto Chula Aí

| Campo | Valor |
|---|---|
| Documento | Análise inicial (ETAPA A, PM §18) |
| Versão | 0.1 — provisória, aguarda entrevista (ETAPA B) |
| Data de registo | 11 de dezembro de 2026 |
| Fontes | [PM] Prompt Mestre do utilizador; [MS] PDF «Project Master Specification», 7 pp. |
| Estado | **Não é a especificação definitiva.** Lacunas críticas em aberto (ver `03` e `05`). |

---

## 1. Resumo do entendimento

O **Chula Aí** é um ecossistema móvel de apoio ao condutor — **não é apenas uma plataforma de boleias** [CONFIRMADO — PM §2.2; MS §1]. Reúne, numa aplicação Android/iOS com painel administrativo web separado:

1. contas, perfis, privacidade e internacionalização PT/EN;
2. amigos e grupos de viagem, com convites e votação de propostas;
3. **CarPool** — criação, pesquisa e reserva de boleias, com aceitação pelo condutor e controlo de lotação no servidor;
4. planeamento/otimização de viagens e recomendação de prioridade de pedidos;
5. cálculo e divisão de custos (combustível, portagens, desvios, troços por participante);
6. registo manual de pagamentos realizados **fora** da aplicação (sem processar dinheiro real);
7. **FuelFinder** — postos e preços de combustível com fonte, data de atualização e cache assinalados;
8. **MyGarage** — garagem digital (veículos próprios e emprestados, abastecimentos, despesas, manutenção, documentos);
9. **DriveSmart** — painel de estatísticas e recomendações transparentes baseadas nos dados do utilizador;
10. notificações push, internas e por e-mail, com preferências;
11. administração web com acesso mínimo a dados pessoais, moderação e auditoria;
12. histórico transversal e exportação (PDF/CSV onde aplicável).

**RoadWatch** é exclusivamente uma ideia de evolução futura [CONFIRMADO no PM §2.2/§4.14; PENDENTE no MS — ver contradição CON-02]. Não entra no MVP nem no âmbito funcional inicial aprovado.

Conceito central (PM §2.2): ajudar o condutor a gerir veículo, percursos, despesas e mobilidade, disponibilizando também partilha social de viagens. O nome deriva de «chular» / pedir boleia (MS §1).

### 1.1 O que o projeto não é [FORA DO ÂMBITO]

| Exclusão | Fonte |
|---|---|
| Não é Uber/Bolt nem transporte profissional remunerado | MS §2 |
| Não processa pagamentos reais; não recolhe dados bancários/cartões reais | PM §4.5; MS §2, RN17–RN19 |
| Não substitui Waze/Google Maps; sem navegação completa | MS §2 |
| Sem GPS/localização permanentes ou em tempo real obrigatórios | PM §4.3; MS §2 |
| Sem OBD/diagnóstico automóvel | MS §2 |
| Emissões/CO₂ removido | MS §2, §23 («CO■», artefacto tipográfico do PDF para CO₂) |
| Sem subscrições implementadas nesta fase (apenas preparar arquitetura futura) | PM §4.6 |
| RoadWatch fora do MVP | PM §4.14 |

---

## 2. Decisões confirmadas (extraídas das fontes)

Classificação **CONFIRMADO** = decisão expressamente aprovada pelo utilizador numa das fontes. Detalhes e impacto em `02_Registo_de_Decisoes.md`.

| ID | Decisão | Fonte |
|---|---|---|
| DEC-001 | Nome «Chula Aí»; conceito = ecossistema do condutor, não só boleias | PM §2.2; MS §1 |
| DEC-002 | Android/iOS; admin web em aplicação separada | PM §2.3; MS §11–§12 |
| DEC-003 | PT e EN desde o início; arquitetura preparada para mais países/moedas/unidades | PM §2.3; MS H01/H02 |
| DEC-004 | Pagamentos fora da app; métodos: dinheiro, MB WAY, transferência, cartão de demonstração, outro; registo manual com histórico/auditoria | PM §4.5; MS §8, RN20–RN24 |
| DEC-005 | Reserva só confirmada após aceitação do condutor; pedidos não ocupam lugar definitivamente antes da aceitação; impedir sobre-lotação com transação no servidor | PM §4.3; MS RN08/RN10 |
| DEC-006 | Cancelamentos não apagam registos: responsável, motivo, data/hora, notificações, atualização de lugares/custos e histórico | PM §4.3; MS RN12 |
| DEC-007 | FuelFinder mostra sempre fonte, data/hora de atualização e aviso se dados antigos/indisponíveis; nunca presumir API pública | PM §4.8; MS RN34–RN37 |
| DEC-008 | Administrador sem acesso desnecessário a dados pessoais: menor privilégio, mascaramento, justificação e auditoria de acessos sensíveis | PM §4.12; MS §11 |
| DEC-009 | Localização só contextual, com permissão e finalidade explicada; alternativa manual sempre possível | PM §11; MS §15, RNF14 |
| DEC-010 | Preservar identificadores A–H (e I só se aprovado) em backlog/requisitos/testes, consolidando duplicados | MS §0, §23 |
| DEC-011 | Documentação em português de Portugal (AO90), formal e técnica | PM §2.1 |
| DEC-012 | Não implementar subscrições agora; preparar limites/planos/permissões apenas como arquitetura futura, sem preços definidos | PM §4.6 |

## 3. Propostas ainda não aprovadas [PROPOSTA]

Nenhum item abaixo deve ser tratado como decisão fechada.

| ID | Proposta | Origem |
|---|---|---|
| PROP-001 | Stack: RN+Expo+TS mobile; NestJS+TS backend REST/OpenAPI; PostgreSQL+PostGIS+Prisma; React+Vite admin; monorepo pnpm (`apps/`+`packages/`); monólito modular | PM §5; MS §12 |
| PROP-002 | Mapas/rotas: avaliar MapLibre e OpenRouteService (e alternativas) quanto a Expo, licenças, custos e quotas | PM §5/§4.8; MS §12 |
| PROP-003 | Fonte de combustível PT (DGEG) através de adaptador independente de fornecedor; investigação obrigatória antes de assumir API | PM §4.8; MS §9 |
| PROP-004 | Navegação inferior: Início, Garagem, Combustível, Boleias, Perfil; design system com modo claro/escuro e acessibilidade | PM §8 |
| PROP-005 | MoSCoW inicial do MS §16 (MUST: auth, veículos, viagens, reservas, lotação, cálculo básico…) | MS §16 |
| PROP-006 | Fases MS F1–F10 **ou** fases PM 0–14 — harmonização pendente | MS §16; PM §12.2 |
| PROP-007 | 13 volumes de documentação (PM §17) como estrutura final | PM §17 |
| PROP-008 | Algoritmo de prioridade de pedidos do CarPool (proximidade, desvios, compatibilidade…) apresentado como recomendação explicável; condutor decide | PM §4.3 |
| PROP-009 | Recomendações DriveSmart por regras transparentes, sem IA avançada; poupança sempre apresentada como estimativa documentada, nunca garantida | PM §4.9; MS §7 |

## 4. Pontos pendentes com maior impacto (resumo)

Lista completa, com alternativas e recomendação por pergunta: `03_Entrevista_ETAPA_B_Perguntas_Pendentes.md`.

1. **Hierarquia PM × MS** quando divergem (ex.: RoadWatch, chat, grupos).
2. **Âmbito do MVP da PAP** vs. «âmbito desejado» de 105/121 funcionalidades.
3. **Peso do CarPool** face a MyGarage/FuelFinder no caminho crítico.
4. **Amigos/grupos/votação/chat/avaliações/recorrências** — o que é MVP, o que é futuro.
5. **Fluxo de pagamentos** — quem declara, quem confirma, parciais e correções (máquina de estados).
6. **Divisão de custos** — condutor incluído? proporcional por troços vs. igual vs. preço fixo/pessoa (B05).
7. **Mapa/rotas/geocoding** e **fonte oficial de preços** — fornecedores por validar; fallback de demonstração rotulado.
8. **Stack/monorepo aprovados?** e publicação nas lojas exigida pela PAP?
9. **Matriz de acessos do admin** (roles, mascaramento, suporte vs. administração).
10. **Internacional vs. só Portugal** no MVP (IPO/IUC/seguro e DGEG são PT-específicos).

## 5. Contradições detetadas (síntese)

Detalhe, severidade e resolução em `05_Contradicoes_e_Lacunas.md`.

| ID | Contradição | Severidade |
|---|---|---|
| CON-01 | MS afirma «105 funcionalidades» A–H; os intervalos somam **121** (A11+B25+C16+D16+E20+F10+G13+H10). Verificado por cálculo. | Alta — rastreabilidade |
| CON-02 | RoadWatch: PM = futuro/fora do MVP; MS = pendente e MoSCoW «COULD» | Alta — âmbito |
| CON-03 | Chat (B19, MESSAGES) «selecionado»/COULD no MS; PM manda não inventar comunicação não aprovada e trata grupo-como-conversa de forma ambígua | Alta — âmbito |
| CON-04 | Amigos, grupos, convites e votação estão no PM §4.2–4.3 mas **ausentes** dos IDs A–H do MS | Alta — âmbito/rastreabilidade |
| CON-05 | Avaliações (B17/B18) e recorrências (B21) no MS; omitidas no elenco do CarPool do PM | Média |
| CON-06 | «Preço/passageiro» fixo (B05) vs. divisão calculada proporcional/igual/personalizada (PM §4.4) — duas fontes de verdade para o valor esperado | Alta — funcional |
| CON-07 | Fluxo de confirmação de pagamento «recomendado mas pendente» (RN25) vs. estados PM sem ator definido | Alta — funcional |
| CON-08 | Admin «detalhes de utilizador» (G04) vs. minimização/mascaramento stronger do PM §4.12 | Média — privacidade |
| CON-09 | Documento PT-específico (IPO/IUC/DGEG) vs. mercado europeu/internacional do PM §2.3 | Média — internacionalização |
| CON-10 | Fases MS F1–F10 vs. fases PM 0–14 com nomes diferentes | Média — planeamento |
| CON-11 | Duplicados: A08≈H01/H02 (idiomas) e B20≈H04 (notificações) | Baixa — consolidar |
| CON-12 | Orientador «por indicar», prazos e exigências da PAP (ex.: publicação nas lojas) desconhecidos | Alta — entrega |

## 6. Lacunas de informação (não presumidas)

- Orientador, calendário/milestones da PAP, formato e critérios de entrega da escola.
- Equipa/autor(es) e disponibilidade — não presumir trabalho individual nem em equipa.
- Elegibilidade de conta («qualquer pessoa elegível», PM §2.3): idade mínima? carta de condução exigida para criar viagens/conduzir?
- Prazos de retenção/apagamento/anonimização (RGPD) — requer validação jurídica; **não fixar períodos sem aprovação**.
- Licença, custo, quota e disponibilidade reais de qualquer mapa/rota/fonte de combustível — requerem investigação com documentação oficial (Volume VII).
- Versões exatas de Expo/React Native/NestJS/Prisma e compatibilidade MapLibre — verificar na implementação, nunca fixar agora (PM §5).

## 7. Riscos imediatos se a especificação for fechada agora

1. **Escopo impossível de demonstrar** se as 121 funcionalidades forem todas «obrigatórias» sem MVP faseado.
2. **Trabalho descartável** se chat/grupos/RoadWatch entrarem no código sem decisão (complexidade de tempo real, moderação, privacidade).
3. **Incoerência financeira** se B05 (preço fixo) e a divisão proporcional disputarem o mesmo valor.
4. **Dependência externa não validada** (combustível/mapas) descoberta tarde, sem fallback honesto rotulado DEMO.
5. **Risco legal/ético** em localização exata de recolha, retenção e acesso admin — exige matriz de privacidade antes dos requisitos G.

## 8. Critério de saída da ETAPA A

A ETAPA A fica concluída quando o utilizador validar este entendimento **ou** corrigir os pontos assinalados. Segue-se a **ETAPA B** (entrevista, Lote 1) e depois a **ETAPA C** (aprovação da estrutura dos volumes e do MVP). Só então se produzem requisitos detalhados (ETAPA D), sem que propostas sejam promovidas a decisões sem registo em `02_Registo_de_Decisoes.md`.

---

## Adenda — ETAPA B parcial (11/12/2026)

O utilizador respondeu a seis perguntas do Lote 1 (ver `03` e DEC-015…DEC-020 em `02`):

1. **Hierarquia:** harmonizar PM × MS caso a caso (DEC-015).
2. **RoadWatch:** entra no MVP (DEC-016) — decisão do utilizador que prevalece sobre a recomendação em contrário desta análise; implica especificação completa de reporte/confirmação/expiração/moderação (ENT-102a pendente).
3. **MVP:** faseado, núcleo primeiro (DEC-017).
4. **Social:** sem camada social no MVP; só CarPool público (DEC-018) — amigos/grupos/votação/chat fora do MVP (classificação FUTURO vs. FORA DO ÂMBITO em ENT-105a).
5. **Pagamentos:** passageiro declara, condutor confirma (DEC-019).
6. **Custos:** proporcional por troços, com igual/personalizada como alternativas (DEC-020).

**Estado:** ETAPA B **incompleta** — faltam ENT-104, ENT-108, ENT-109, ENT-110 e as sub-decisões ENT-102a/105a/105b/107a/107b. A ETAPA C só pode fechar o MVP depois dessas respostas, porque RoadWatch no MVP (DEC-016) e a ausência de social (DEC-018) mudam o núcleo faseado.
