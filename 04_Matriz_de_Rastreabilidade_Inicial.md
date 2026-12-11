# Matriz de Rastreabilidade Inicial — MS A–H/I ↔ Prompt Mestre

> Finalidade: preservar os IDs do MS (DEC-012) e mostrar onde cada conceito do PM se encaixa.
> Prefixos RF- são **proposta** (PM §6) a aprovar na ETAPA C; não são ainda requisitos numerados.

## 1. Contagem verificada

| Grupo MS | Intervalo | Quantidade aritmética |
|---|---|---|
| A — Contas | A01–A11 | 11 |
| B — CarPool | B01–B25 | 25 |
| C — Pagamentos e custos | C01–C16 | 16 |
| D — FuelFinder | D01–D16 | 16 |
| E — MyGarage | E01–E20 | 20 |
| F — DriveSmart | F01–F10 | 10 |
| G — Administração | G01–G13 | 13 |
| H — Gerais | H01–H10 | 10 |
| **Total A–H** | | **121** |
| I — RoadWatch (propostas) | I01–I15 | 15 |
| **Total A–I** | | **136** |

⚠ O MS afirma «105 funcionalidades» (MS §0/§3). Diferença: **16**. Não corrigir sem aprovação (ENT-103/CON-01): ou faltam IDs na contagem do autor, ou o total está errado.

## 2. Correspondência por módulo

| MS (origem) | Módulo PM | Prefixo RF proposto | Notas / duplicados |
|---|---|---|---|
| A01–A11 Contas | §4.1 Contas e utilizadores | `RF-AUT` | A08 = H01/H02 (idiomas) → consolidar num requisito i18n |
| — (ausente) Amigos | §4.2 Amigos e grupos | `RF-SOC` (novo) | Sem ID no MS — CON-04. Criar IDs novos, ex.: SOC-001… |
| — (ausente) Grupos/convites/membros | §4.2 | `RF-GRP` (novo) | Sem ID no MS — CON-04 |
| — (ausente) Votação de propostas | §4.3 | `RF-VOT` (novo) | Sem ID no MS — CON-04 |
| B19 Chat; MESSAGES | §4.2 (ambíguo) | `RF-MSG` (se aprovado) | CON-03/ENT-105 |
| B01–B16, B22–B25 CarPool | §4.3 Boleias | `RF-RID` | B05 conflita com divisão calculada — CON-06 |
| B17/B18 Avaliações | (omitido no PM) | `RF-REV` | CON-05/ENT-105 |
| B21 Recorrências | (omitido no PM) | `RF-RID` (subtipo) | CON-05/ENT-105 |
| B20 Notificações | §4.11 | `RF-NOT` | = H04 → consolidar (CON-11) |
| C01–C16 Custos/pagamentos | §4.4–4.5 | `RF-CST` / `RF-PAG` | Dois prefixos a aprovar; fluxo ENT-106/107 |
| D01–D16 FuelFinder | §4.8 | `RF-FUEL` | Depende de ENT-108 (fonte/mapas) |
| E01–E20 MyGarage | §4.6–4.7, §4.10 | `RF-GAR`, `RF-REF` (abastecimentos) | Veículo emprestado/monolito futuro: sem ID MS |
| F01–F10 DriveSmart | §4.9 | `RF-DS` | F10 gamificação: aprovar (ENT-212) |
| G01–G13 Admin | §4.12 | `RF-ADM` | Matriz de acessos ENT-110 |
| H01/H02 Idiomas; H03 tema; H05 localização; H06 preferências; H07–H10 ajuda/termos/exportação | §4.1/§4.13, §8, §11 | `RF-I18N`, `RF-NOT`, transversal | H10 exportação RGPD liga a §4.13 |
| I01–I15 RoadWatch | §4.14 (futuro) | — (sem RF no MVP) | Só FUTURO; RF só se ENT-102 mudar |

## 3. Conceitos do PM sem correspondência direta no MS

| Conceito PM | Secção PM | ID MS próximo | Ação proposta |
|---|---|---|---|
| Amizades (pedir/aceitar/remover) | §4.2 | — | Novo `RF-SOC` |
| Grupos, membros, convites, saída do criador | §4.2 | — | Novo `RF-GRP`; regras ENT-202 |
| Votação de propostas de viagem | §4.3 | — | Novo `RF-VOT`; ENT-203 |
| Viagem privada (grupo) vs. pública | §4.3 | B06 pesquisa | Atributo de visibilidade em `RF-RID`; ENT-207 |
| Prioridade/recomendação de pedidos | §4.3 | B24 compatibilidade | Estender B24 ou novo sub-requisito; ENT-205 |
| Veículo emprestado (ficha temporária) | §4.6 | E01 | Novo `RF-GAR-TMP`; ENT-208 |
| Categorias dia-a-dia/lazer; veículo principal/ativo | §4.6 | E12 (ambíguo: despesas?) | Desambiguar E12; ENT-209 |
| Preparação para planos/limites (monetização) | §4.6 | — | FUTURO; sem RF implementável |
| Histórico transversal pesquisável/filtrável | §4.13 | A06/B16/C13/E10 | Requisito transversal `RF-HIS` a desenhar |
| Recálculo após desistência com decisão do grupo | §4.4 | C14 correções | Regra nova em `RF-CST`; ENT-107 |

## 4. Regras de negócio do MS já numeradas

RN01–RN44 (MS §4) ficam como base do futuro capítulo de regras (PM §7, prefixo proposto `RN-…`), com ajustes onde ENT-101…110 decidirem (ex.: RN25 deixa de ser «pendente» se ENT-106=A). RoadWatch RN39–RN44 só têm efeito se ENT-102 mudar.
