# VOLUME I — Visão, Objetivos e Âmbito

## 1. Identificação

| Item | Valor |
|---|---|
| Nome | Chula Aí (de «chular» / pedir boleia) |
| Natureza | PAP — Técnico de Gestão e Programação de Sistemas Informáticos |
| Escola / ano | Escola Profissional de Vila do Conde / 2026-2027 |
| Plataformas | Android e iOS (Expo) + admin web separada |
| Idiomas | Português e inglês desde o MVP |
| Mercado funcional inicial | Portugal (regras, documentos, fonte de combustível); arquitetura multi-país |

## 2. Problema e conceito

Conduzir implica custos dispersos (combustível, portagens, manutenção, documentos com prazo), veículos com consumos desconhecidos e deslocações que poderiam ser partilhadas. O condutor não tem, num só lugar acessível, garagem digital, comparação de preços com proveniência, divisão transparente de custos de uma boleia e avisos rodoviários comunitários básicos.

**Conceito:** ecossistema móvel do condutor — gerir veículo e despesas, poupar em combustível, partilhar viagens com custos calculados e registar pagamentos feitos fora da app, e reportar/verificar alertas rodoviários simples. Não é uma plataforma de transporte profissional nem um navegador.

## 3. Objetivos

### 3.1 Gerais
1. Centralizar a gestão de veículos, abastecimentos, despesas, manutenção e documentos.
2. Permitir publicar, encontrar e reservar boleias públicas com lotação íntegra e custos explicáveis.
3. Registar pagamentos externos com auditoria, sem processar dinheiro.
4. Mostrar postos/preços **com fonte e idade dos dados**, nunca como valores inventados.
5. Apoiar decisões com estatísticas transparentes (DriveSmart).
6. Reduzir risco rodoviário imediato com alertas comunitários moderados (RoadWatch MVP-lite).

### 3.2 Específicos (verificáveis)
- OG-01: utilizador conclui registo→veículo→abastecimento→consumo em ≤10 min numa sessão guiada de teste.
- OG-02: duas aceitações simultâneas para o último lugar resultam em exatamente uma reserva aceite (teste TC-RID-02).
- OG-03: cada valor de custo mostra fórmula, distância, consumo, preço e pressupostos.
- OG-04: nenhum ecrã apresenta preço de combustível sem fonte/data ou selo DEMO.
- OG-05: alerta RoadWatch expira sempre por TTL e pode ser resolvido/removido com registo.

## 4. Público e personas

| Persona | Objetivo | Necessidade nuclear |
|---|---|---|
| Condutor diário | Controlar custos do seu carro | MyGarage, consumo, lembretes, FuelFinder |
| Passageiro ocasional | Encontrar boleia fiável | Pesquisa pública, reserva com aceitação, custo por troço |
| Condutor partilhador | Publicar viagem e dividir custos | Criar viagem, aceitar pedidos, registo de pagamentos |
| Utilizador com veículo emprestado | Calcular custo sem registar o carro | Ficha temporária (DEC-030) |
| Suporte/administrador (2 papéis) | Operar sem expor dados pessoais | Admin mascarado e auditado (DEC-024) |

Registo aberto a pessoas elegíveis; elegibilidade jurídica final pendente de validação (Volume XIII). Passageiros não precisam de carta de condução; só condutores publicam viagens (**RF-RID**, validação de habilitação apenas declarativa no MVP — não verificamos documentos oficiais).

## 5. Âmbito

### 5.1 MVP da PAP (DEC-028) — MUST
Fundação (auth, perfil, PT/EN, modo escuro), MyGarage, FuelFinder/Mapa, CarPool público, custos/pagamentos registados, DriveSmart essencial, RoadWatch MVP-lite, notificações essenciais, admin mínimo, histórico/exportação, testes críticos. Detalhado no Volume II.

### 5.2 Versão completa da PAP — SHOULD/COULD
Postos na rota, alertas de preço avançados, comparações DriveSmart alargadas, estatísticas admin, exportações adicionais, recorrência de lembretes avançada — apenas após o MVP passar nos gates do Volume X.

### 5.3 Futuro (documentado, sem implementação)
Amigos/grupos/votação/chat/avaliações/recorrências (DEC-026), subscrições/planos, pagamentos reais (estudo jurídico separado), navegação, OBD, RoadWatch avançado e multi-país completo — Volume XIII.

### 5.4 Exclusões permanentes nesta entrega
Transporte profissional remunerado; cobrança na app; dados bancários/cartões reais; GPS contínuo; aconselhamento jurídico/fiscal; verificação oficial de IPO/IUC/seguro (são datas inseridas pelo utilizador).

## 6. Pressupostos, restrições e riscos

| # | Pressuposto/restrição | Tratamento |
|---|---|---|
| A1 | Calendário/orientador desconhecidos | Roadmap em esforço relativo, sem datas inventadas; rever na ETAPA C com orientador |
| A2 | Fonte oficial de preços pode não ser automatizável | Adaptador + DEMO rotulado (DEC-022); nunca preço real simulado |
| A3 | Mapas/rotas têm licença/custo/quota | Spike com critérios de saída; fallback manual declarado |
| A4 | Âmbito é grande para uma PAP | Fases MoSCoW + gates; núcleo primeiro (DEC-017/021) |
| A5 | Alertas falsos/divulgação de localização | TTL curto, confirmações, moderação reativa, minimização (DEC-025) |
| A6 | Pagamento fora da app gera disputas | Fluxo declara→confirma, auditoria append-only, PDF (DEC-019) |

## 7. Critérios de sucesso da entrega

Demonstração integral e repetível dos fluxos MUST em dispositivo/emulador, com backend e BD próprios, dados DEMO rotulados onde aplicável, testes críticos executados com evidência real, relatório/manual coerentes com esta especificação e limitações declaradas. Publicação nas lojas **não** é critério (DEC-023), salvo exigência posterior do orientador.
