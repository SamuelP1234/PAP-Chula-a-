# Calendário até à Primeira Apresentação — 15 de fevereiro

| Campo | Valor |
|---|---|
| Marco | **15 de fevereiro de 2027** — primeira apresentação da PAP **[data indicada pelo utilizador em 11/12/2026]** |
| Relatório final | **Data não definida** (DEC-045, 14/12/2026) — não inventar; marcar quando a escola/orientador indicar |
| Janela | 11/12/2026 → 15/02/2027 (≈9 semanas) |
| Estratégia | Núcleo demonstrável primeiro; RoadWatch/social só entram se o núcleo estiver estável (DEC-017/021) |

## 1. O que tem de estar demonstrável a 15 de fevereiro (mínimo profissional)

1. App a correr em emulador/dispositivo: registo/login, perfil PT/EN.
2. MyGarage: criar veículo → registar abastecimento → ver consumo calculado.
3. FuelFinder real: lista/mapa de postos DGEG com preço, fonte e data de atualização (adaptador validado na Fase 0).
4. CarPool em fluxo completo gravável: criar viagem → pedir → condutor aceitar (sem sobre-lotação) → custo por troço → passageiro declara pagamento → condutor confirma.
5. Slides da apresentação + documento de anteprojeto coerente com esta especificação.

RoadWatch MVP-lite, DriveSmart alargado e admin completo são **desejáveis** para a apresentação, não pré-condições: entram se os gates abaixo forem cumpridos, por esta ordem de corte (primeiro a sair): alertas de preço/postos na rota → gráficos DriveSmart avançados → RoadWatch (mantém-se o desenho) → PDF de pagamentos (mantém-se o ecrã de resumo).

## 2. Plano inverso (semanas flexíveis — sem datas inventadas de exame/férias)

| Período | Objetivo | Gate de saída (evidência real) |
|---|---|---|
| 11–31 dez | Fechar PLA-009/010; scaffold monorepo (INF-001…006); S1 auth+perfil | Docker+PostGIS a correr; CI local verde; login funcional |
| 1–12 jan | S2 MyGarage+abastecimentos+consumo; ingestão DGEG real (FUEL-001/002) | TC-REF-01 verde; preços DGEG com proveniência na app |
| 13–26 jan | S4 CarPool público + custos por troço + pagamentos (RID/CST/PAG) | TC-RID-02 (concorrência) e TC-CST-01/02 verdes |
| 27 jan–5 fev | DriveSmart essencial; RoadWatch lite se gate anterior OK; notificações essenciais | TC-RDW verdes ou funcionalidade cortada por registo |
| 6–10 fev | Congelar funcionalidades; testes E2E dos fluxos da demo; seed/contas demo | Guião de demo executado de ponta a ponta 1 vez |
| 11–14 fev | Slides, anteprojeto, ensaio cronometrado, fallback (vídeo/screenshots) | Apresentação ensaiada 2×; slides sem números inventados |
| **15 fev** | **Primeira apresentação** | — |

## 3. Riscos do calendário e mitigação

| Risco | Mitigação já no plano |
|---|---|
| Mapa dev build (iOS/Android) demora | Spike PLA-009 em dezembro; fallback lista sem mapa não bloqueia o resto |
| Fonte DGEG muda formato | Testes de contrato do parser (`spikes/dgeg`) correm no CI |
| CarPool atrasa o núcleo | Ordem de corte explícita; garage/fuel demonstram valor mesmo sem boleia completa |
| Apresentação exige papelada da escola | Confirmar formato com orientador na primeira oportunidade (PEND-01) |
