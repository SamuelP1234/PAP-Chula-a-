# Contradições e Lacunas Identificadas na ETAPA A

Severidade: **Alta** = altera âmbito, arquitetura ou entrega; **Média** = altera requisitos de um módulo; **Baixa** = higiene documental.
Fontes: [PM] Prompt Mestre; [MS] PDF Project Master Specification.

| ID | Contradição / lacuna | Fontes | Sev. | Impacto se não resolvida | Resolução |
|---|---|---|---|---|---|
| CON-01 | «105 funcionalidades» A–H, mas os intervalos somam 121 (diferença 16) | MS §0/§3; cálculo ETAPA A | Alta | Backlog, MoSCoW e percentagem de conclusão errados | ENT-103; corrigir total ou listar IDs excluídos |
| CON-02 | RoadWatch: futuro/fora do MVP (PM) vs. pendente + COULD (MS) | PM §2.2/§4.14; MS §2/§10/§16 | Alta | Segundo produto dentro da PAP; moderação/risco rodoviário | ENT-102 |
| CON-03 | Chat «selecionado» (B19/MESSAGES) vs. «não inventar comunicação não aprovada» (PM) | MS B19/RN14; PM §4.2/§9 | Alta | Tempo-real, retenção de mensagens, acesso admin | ENT-105 |
| CON-04 | Amigos/grupos/convites/votação no PM, ausentes dos IDs A–H | PM §4.2–4.3; MS §3 | Alta | Sem IDs não há rastreabilidade nem tarefas/testes | ENT-101/105; novos RF-SOC/GRP/VOT |
| CON-05 | Avaliações (B17/B18) e recorrências (B21) só no MS | MS §3; PM §4.3 (omissas) | Média | Confiança/reputação e modelo de viagens repetidas | ENT-105 |
| CON-06 | Preço fixo/passageiro (B05) vs. divisão calculada proporcional/igual/personalizada | MS B05/C01–C04; PM §4.4 | Alta | Duas «verdades» para o valor esperado de pagamento | ENT-107 |
| CON-07 | Estados de pagamento sem atores definidos; confirmação dual apenas «recomendada» | PM §4.5; MS RN25/§8 | Alta | Disputas, auditoria dúbia, PDF incorreto | ENT-106 |
| CON-08 | G04 «detalhes do utilizador» vs. minimização/mascaramento PM | MS G04; PM §4.12 | Média | Sobre-exposição de dados pessoais no admin | ENT-110 |
| CON-09 | IPO/IUC/DGEG são PT; PM visa PT+Europa multi-país | MS E16–E18/D; PM §2.3 | Média | Regras/documentos errados fora de PT | ENT-215 (MVP PT, arquitetura multi) |
| CON-10 | Fases MS F1–F10 vs. fases PM 0–14 incompatíveis em nome/granularidade | MS §16; PM §12.2 | Média | Roadmap/tarefas sem correspondência | ETAPA C: adotar PM 0–14 e mapear F1–F10 |
| CON-11 | Duplicados: A08≈H01/H02; B20≈H04 | MS §3 | Baixa | Requisitos/testes repetidos | Consolidar mantendo aliases (DEC-012) |
| CON-12 | Orientador, calendário, critérios e publicação nas lojas desconhecidos | PM §2.1 «por indicar»; MS §2 | Alta | MVP e datas podem não corresponder ao exigido | ENT-109 + confirmar com orientador/escola |
| CON-13 | «Grupos como conversa de grupo» sem dizer se há mensagens (PM §4.2) | PM §4.2/§9 | Média | ERD/API de mensagens podem nascer sem aprovação | ENT-105 |
| CON-14 | Lotação: total de lugares vs. ocupação por troços em viagens com paragens | PM §4.3–4.4; MS RN08 | Média | Sobrelotação num troço ou recusas indevidas | ENT-204 |
| CON-15 | Elegibilidade de conta indefinida («qualquer pessoa elegível») | PM §2.3; MS §1 | Média | Registos, permissões de condução/publicação | ENT-201 |
| CON-16 | Retenção/anonimização sem prazos; eliminação de conta remetida para «processo legal» genérico | PM §4.13; MS RN04 | Média | RGPD, backups, históricos de pagamentos/viagens | ENT-214 + validação jurídica |
| CON-17 | Princípio «condutor incluído na divisão?» em aberto nos dois documentos | PM §4.4; MS §7 | Alta | Todos os cálculos e resumos PDF | ENT-107 |
| CON-18 | E12 «categorias» no MS ambíguo (veículo? despesa?) vs. categorias PM dia-a-dia/lazer e de despesa | MS E12; PM §4.6 | Baixa | Modelo de dados errado | ENT-209 |
| CON-19 | «CO■» no PDF (CO₂) — artefacto de encoding propaga-se a citações | MS §2/§23/§24 | Baixa | Ambiguidade em exclusões | Normalizar para CO₂ nas citações futuras |

## Atualização pós-Lote 1 (11/12/2026)

| ID | Estado após respostas à entrevista |
|---|---|
| CON-02 | **Resolvido por decisão:** RoadWatch entra no MVP (DEC-016/ENT-102=C). Novas lacunas: ENT-102a. |
| CON-03 | **Resolvido para o MVP:** sem camada social/chat no MVP (DEC-018). Chat fica FUTURO ou FORA — ENT-105a. |
| CON-04 | **Resolvido para o MVP:** amigos/grupos/votação fora do MVP (DEC-018); IDs RF-SOC/GRP/VOT só se ENT-105a os mantiver como FUTURO. |
| CON-05 | **Parcialmente resolvido:** avaliações/recorrências fora do pacote MVP respondido; esclarecimento em ENT-105b. |
| CON-06 | **Resolvido:** modelo proporcional por troços (DEC-020); B05 = resultado/override. Sub-decisões ENT-107a/b. |
| CON-07 | **Resolvido:** fluxo dual declara→confirma (DEC-019); máquina de estados detalhada na ETAPA D. |
| CON-01, CON-08…CON-19 | Por resolver (ver ENT-103/104/108/109/110 e Lote 2). |

## Lacunas que não são contradições (informação inexistente nas fontes)

1. Identidade do(s) autor(es), equipa e disponibilidade semanal.
2. Orçamento para serviços (mapas, push, loja de aplicações) — presumir **zero/validação** até prova em contrário.
3. Existência de API/ficheiro oficial de preços para qualquer país, incluindo Portugal (DGEG a investigar — ENT-108).
4. Versões concretas de frameworks e compatibilidade futura (verificar na implementação).
5. Resultados de inquérito, testes de usabilidade ou qualquer métrica de utilização — **inexistentes**; não inventar (PM §3.1, MS §21).

## Nota de método

Nenhuma contradição foi «resolvida» por esta análise: foram apenas registadas, classificadas e ligadas à pergunta da entrevista que as resolve (PM §3.2/§18 ETAPA A→B). A promoção de qualquer proposta a decisão exige resposta do utilizador e entrada em `02_Registo_de_Decisoes.md`.
