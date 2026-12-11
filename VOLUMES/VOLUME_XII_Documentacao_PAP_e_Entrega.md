# VOLUME XII — Documentação Académica da PAP e Entrega

## 1. Estrutura sugerida do relatório (ajustar ao regulamento da escola)

1. Capa, agradecimentos, resumo/abstract, índice e listas de figuras/tabelas/abreviaturas
2. Introdução: contexto, problema, objetivos (Vol. I) **[INSERIR enquadramento pessoal/escola]**
3. Enquadramento teórico: mobilidade partilhada, gestão de custos de veículo, geodados, RGPD — só fontes reais consultadas e datadas
4. Estudo de mercado e inquérito: **[INSERIR método, amostra real e resultados]** — se não houver inquérito, declarar a omissão em vez de inventar percentagens
5. Requisitos e regras (Volumes II–III resumidos, IDs preservados)
6. Modelação (ERD Vol. VI, máquinas de estado Vol. III)
7. Tecnologias e arquitetura (Vol. V) com justificações e spikes (resultados reais PLA-009/010)
8. Implementação por fatias (Vol. IX) com figuras reais de ecrãs
9. Testes e resultados (Vol. X): comandos, ambientes, contagens reais de passados/falhados, defeitos
10. Aspetos legais/éticos/privacidade (Vol. VIII), limitações (fonte de preços/DEMO, lojas, âmbito futuro)
11. Conclusão e trabalho futuro (Vol. XIII)
12. Bibliografia (URLs/versões consultadas), anexos (manual, OpenAPI, registos de decisão)

## 2. Evidências a recolher durante o desenvolvimento

| Quando | Evidência (guardar desde já) |
|---|---|
| Spikes | Notas com data, versões testadas, decisão tomada |
| Cada slice | Commit/tag, comandos de teste + saída real, screenshots com DEMO visível |
| Integrações | Fichas de fornecedor (licença/quota/custo reais ou «não validado») |
| Usabilidade | Guião, participantes anonimizados, observações, alterações feitas |
| Operação | Resultado de restore, healthchecks, defeitos conhecidos |

## 3. Manual do utilizador (estrutura)

Instalação/acesso demo → conta e verificação → garagem (próprio/emprestado) → abastecer e ler consumo → despesas/manutenção/documentos → mapa/combustível (interpretar selos) → boleias (pedir/aceitar/cancelar) → custos e pagamentos (declarar/confirmar, PDF) → RoadWatch (reportar/confirmar, nunca a conduzir) → notificações/definições → exportar/eliminar conta → resolução de problemas (offline, sem GPS, preço antigo).

## 4. Manual técnico (estrutura)

Pré-requisitos e versões reais → arrancar com Docker → variáveis de ambiente (sem segredos) → migrar/seed DEMO → correr testes (unitários/integração/E2E com comandos) → builds mobile/admin → troubleshooting (MapLibre/dev build, PostGIS, mail) → backup/restore → onde está cada módulo/endpoint.

## 5. Demonstração e defesa (guião de ~12 min + fallbacks)

1. Problema e conceito (2 min). 2. Garagem→abastecimento→consumo (2 min). 3. Mapa combustível com selo de fonte/DEMO (1 min). 4. Criar viagem, pedido de outra conta, aceite sem sobre-lotação (3 min). 5. Custo por troço e pagamento declara→confirma→PDF (2 min). 6. RoadWatch: reportar/confirmar/expirar (1 min). 7. Admin mascarado e limitações/trabalho futuro (1 min).
Fallbacks: vídeo curto pré-gravado dos fluxos críticos, screenshots etiquetados, modo offline com cache datada. Ensaio cronometrado pelo menos duas vezes; nunca depender de rede de terceiros para o núcleo (Vol. XI, runbooks).

## 6. Checklist final de entrega

- [ ] Baseline documental == código (desvios registados em `02`)
- [ ] TC críticos executados com evidência real arquivada
- [ ] DEMO rotulado em dados e relatório; preços reais só com fonte citada
- [ ] Sem segredos no repositório/bundle; contas de teste removíveis
- [ ] Restore de backup testado; manual técnico reproduzível
- [ ] Relatório sem resultados inquérito/testes inventados; placeholders substituídos ou omissões declaradas
- [ ] Orientador revê DEC-028 (MVP) e limitações conhecidas
