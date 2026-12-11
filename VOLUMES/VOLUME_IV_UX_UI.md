# VOLUME IV — Experiência de Utilizador e Design

## 1. Princípios

Rápido nas tarefas repetidas (abastecer em <30 s), honesto nos dados (fonte/data/DEMO sempre visíveis), calmo em movimento (RoadWatch só com veículo parado; nenhum fluxo exige ler ao conduzir), acessível por omissão e idêntico em PT/EN. Protótipos validados com testes de usabilidade do Volume X antes de fixar a identidade final.

## 2. Arquitetura de navegação

Barra inferior (5): **Início · Boleias · Mapa · Garagem · Perfil**
O separador **Mapa** agrega FuelFinder e RoadWatch em segmentos — evita 6 separadores e partilha mapa/cache/localização.

```mermaid
flowchart LR
  INI[Início] --> BOL[Boleias]
  INI --> MAP[Mapa]
  INI --> GAR[Garagem]
  INI --> PER[Perfil]
  BOL --> DET[Detalhe viagem] --> RES[Reservar/Pagar]
  MAP --> FR[Combustível] & RW[RoadWatch]
  GAR --> VEI[Veículo] --> ABS[Abastecimentos] & MAN[Manutenção]
```

Perfis/Definições vivem em Perfil; Início resume: próximo lembrete, gasto do mês, viagens minhas, alertas RoadWatch próximos (consulta), pagamentos pendentes.

## 3. Design system (proposta v1.0 a validar em protótipo)

| Token | Proposta | Uso |
|---|---|---|
| Primária | `#0F3B4D` (azul-petróleo escuro) | Ações, cabeçalhos |
| Destaque | `#E8B33A` (âmbar) | Alertas Fuel/RoadWatch, destaques |
| Sucesso/Erro/Aviso | `#1E7A4C` / `#B3261E` / `#8A5A00` | Estados, sempre com ícone+texto |
| Superfície | Branco / `#0E1518` (escuro) | Modo claro/escuro |
| Fonte | Sistema (SF/Roboto) por legibilidade nativa | Escala 12/14/16/20/28 |
| Espaçamento/raio | 4/8/12/16/24; raio 12; alvo mínimo 44dp | Cartões, botões, inputs |

Componentes obrigatórios: botão primário/secundário, campo com erro associado, cartão, lista, chip de filtro, selo de fonte de preço, gráfico simples, mapa com marcador acessível por lista equivalente, estados vazio/carregando/erro/offline, diálogo de confirmação destrutiva com motivo.

## 4. Catálogo de ecrãs

| ID | Ecrã | Objetivo/componentes | Estados e permissões |
|---|---|---|---|
| SCR-001 | Onboarding/Auth | Registo/login/reset/verificação; atalho «continuar sem localização» | Erros inline; rate-limit visível sem enumerar contas |
| SCR-010 | Início | Resumo pessoal, atalhos, lembretes, pendentes | Vazio guiado no 1.º arranque |
| SCR-020 | Garagem (lista) | Veículos próprios/temporários, principal/ativo, CTA adicionar | Sem veículos ⇒ explicação + 2 CTAs |
| SCR-021 | Veículo (detalhe) | Consumo, km, custos, documentos, manutenção, atalhos | Trokar ativo; corrigir km com motivo |
| SCR-022 | Novo/editar veículo | Campos por tipo; modo emprestado temporário | Validação por campo; rascunho local |
| SCR-023 | Abastecimento | Valor/preço→litros calculados ao vivo, posto, km, completo/parcial | Preço ausente pede declaração rotulada |
| SCR-024 | Despesa/Manutenção/Documento | Categoria, valor, data/km, alvo de lembrete | Sugestão editável (RN-GAR-05) |
| SCR-030 | DriveSmart | Totais, gráficos, recomendações explicáveis, poupança estimada | «Dados insuficientes» com próximo passo |
| SCR-040 | Boleias (pesquisa) | Filtros origem/destino/data/lugares, lista com custo do troço só após contexto | Sem resultados ⇒ limpar filtros |
| SCR-041 | Criar viagem | Locais/paragens, veículo, lugares, método de divisão, pré-visualização por troço | Condutor incluído (RN-CST-04) editável pré-aceites |
| SCR-042 | Detalhe viagem | Percurso/paragens, lugares por troço, custo estimado, regras, CTA pedir | Recolha exata oculta a não aceites |
| SCR-043 | Minhas viagens/pagamentos | Pedidos, aceites, saldos, declarar pagamento, PDF | Fluxo dual claro (RN-PAG-02) |
| SCR-050 | Mapa—Combustível | Marcadores/lista, filtros, selos fonte/idade, detalhe, favorito | Offline/stale/DEMO explícitos |
| SCR-051 | Mapa—RoadWatch | Camadas por tipo, lista acessível, reportar (parado), confirmar/resolver | Aviso «não interagir a conduzir» |
| SCR-060 | Notificações | Inbox por categoria, marcar lida, deep-links | Respeita preferências (push) |
| SCR-070 | Perfil/Definições | Conta, sessões, privacidade, idioma/tema, exportar/eliminar | Zona de perigo separada, com confirmação |

Fluxos a prototipar primeiro: registo→1.º veículo→abastecimento; criar viagem→aceitar; declarar→confirmar pagamento; reportar alerta. Testes TU no Volume X.

## 5. Acessibilidade, i18n e responsividade

- WCAG 2.2 AA como alvo prático: contraste, foco, leitores de ecrã, texto escalável, movimento reduzido.
- Toda a localização geográfica tem equivalente textual/lista; mapa nunca é o único meio de concluir a tarefa.
- Copy keys `pt/en` desde o início; moeda `€`, km, datas locais; strings preparadas para plural/género.
- Telefone (retrato) é o alvo; tablets/desktop usam coluna máx. 720dp centrada. Teclado não tapa CTAs (scroll + inset).
- RoadWatch: botão reportar exige ecrã parado/2 toques; nenhum alerta exige resposta imediata.

## 6. Conteúdo e tom

PT-PT direto, sem jargão desnecessário. Termos monetários sempre «estimativa»/«registo de pagamento externo». Selos obrigatórios: `Fonte: … · atualizado há …`, `DEMO`, «não verificado oficialmente», «distância declarada».
