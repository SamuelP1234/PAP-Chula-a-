# VOLUME X — Testes e Garantia de Qualidade

## 1. Princípios

Nenhum teste é dado como passado sem execução registada (comando, ambiente, data, resultado). Pirâmide: unitários (fórmulas/estados) → integração API/BD (transações, permissões) → E2E nos fluxos-core → usabilidade/acessibilidade. Fixtures com dados DEMO rotulados; nunca dados reais de terceiros.

## 2. Casos de teste (objetivo → passos → esperado)

| ID | Objetivo | Passos essenciais | Esperado (critério) |
|---|---|---|---|
| TC-AUT-01 | Registo+verificação | Registar, verificar e-mail de teste, publicar viagem | Não verificado bloqueia publicar; verificado permite |
| TC-AUT-02 | Refresh/revogação | Login em 2 sessões, reutilizar refresh antigo, revogar uma | Reutilização derruba família; outra sessão revogada perde acesso |
| TC-AUT-03 | Suspensão | ADMIN suspende com motivo; utilizador tenta refresh | 403, sessões revogadas, auditoria existe |
| TC-AUT-04 | Segredos/logs | Login/reset incorretos; inspecionar logs/bundle | Sem palavras-passe/tokens; anti-enumeração |
| TC-GAR-01 | Veículo por tipo | Criar ligeiro e moto; campo inválido | Erros por campo; válidos persistem |
| TC-GAR-02 | Emprestado | Criar temporário, usar em viagem, converter | Custo idêntico; registos preservados após converter |
| TC-REF-01 | Consumo | 2 depósitos completos (ex. Vol. III) + 1 parcial | 6,5 L/100km no intervalo completo; parcial sinalizado |
| TC-FUEL-01 | Proveniência | Listar/detalhar posto | Cada preço com fonte/fetchedAt/freshness ou DEMO |
| TC-FUEL-02 | Stale/cache | Forçar fetchedAt antigo e fonte offline | Selo «antigo»/cache datada ou indisponível |
| TC-FUEL-03 | Filtros | Filtrar combustível/marca/raio, ordenar preço | Ausentes no fim e assinalados; sem resultados ⇒ vazio explicado |
| TC-RID-01 | Criar/pesquisar viagem | Publicar 2 viagens, pesquisar filtros | Só pública futura aparece; detalhe mostra lugares por troço |
| TC-RID-02 | **Concorrência último lugar** | 20 pedidos; aceitar em paralelo (API) | Exatamente 1 aceite; restantes 409; sem sobre-lotação por troço |
| TC-RID-03 | Privacidade da recolha | Anónimo/aceite consultam detalhe | Exata só ao aceite; público só localidade |
| TC-RID-04 | Cancelamento/recálculo | Passageiro e condutor cancelam com motivo | Lugares libertados, notificação, nova versão de custo, histórico preservado |
| TC-CST-01 | Ex. A troço único | 200 km/6,5/1,80 +12€, 3 ocupantes | 11,80 € cada |
| TC-CST-02 | Ex. B multi-troço | Vol. III B | P1/P2/condutor 9,33/5,73/9,33 |
| TC-CST-03 | Igual/personalizada | Aplicar métodos | Soma = total ± regra arredondamento |
| TC-PAG-01 | Declara→confirma | Declarar, condutor confirmar | `PAID`, saldo 0, eventos com autores |
| TC-PAG-02 | Parcial | Confirmar 40% e depois resto | `PARTIAL`→`PAID`; saldo nunca negativo |
| TC-PAG-03 | Correção | Corrigir valor com motivo | Evento novo; histórico anterior legível |
| TC-PAG-04 | Sem dados bancários | Tentar declarar com IBAN/cartão no texto/campo extra | Rejeitado/aviso; nada persistido como credencial |
| TC-PAG-05 | PDF | Gerar resumo após pagamentos | PDF só participantes; quotas/valores = API |
| TC-RDW-01 | Reportar/confirmar | Criar alerta, autor tenta autoconfirmar, outro confirma | Auto-confirmação recusada; contador único |
| TC-RDW-02 | Resolver/expirar | 3 resoluções distintas; TTL vencido em outro alerta | Resolvido/expirado fora dos ativos |
| TC-RDW-03 | Moderação | Denunciar e remover como SUPORTE c/ motivo | Fila + auditoria; autor não exposto |
| TC-DS-01 | Recomendação insuficiente/suficiente | Poucos dados vs. tendência de consumo | Sem dados: «insuficiente»; com dados: regra/impacto mostrados |
| TC-ADM-01 | RBAC/máscara | SUPORTE tenta suspender e ver exatos/finanças | 403/payload mascarado |
| TC-ADM-02 | Sem sessão admin indevida | Utilizador USER em rotas /admin | 401/403 |
| TC-GEN-01 | i18n/tema/acessibilidade | Mudar EN, tema escuro, leitor de ecrã básico | Sem PT residual nos fluxos-core; focos/labels presentes |
| TC-GEN-02 | Export/eliminar | Exportar próprio; eliminar conta de teste | Só próprios; eliminada não autentica; anonimização conforme Vol. VIII |
| TC-OPS-01 | Backup/restore | Restore em BD vazia + smoke | Login/viagem funcionam; evidência guardada |
| TU-01…05 | Usabilidade (Vol. IV fluxos) | 3–5 utilizadores por fluxo, tarefas cronometradas | Erros/tempos registados; correções antes de fixar UI |

## 3. Gates e Definition of Done

- **Gate por slice:** testes do slice verdes em CI + nenhum defeito crítico aberto.
- **Gate de entrega (Fase 14):** TC críticos (AUT, REF, FUEL, RID-02, CST, PAG, RDW, ADM, OPS) executados em ambiente de demonstração, com evidência arquivada; lista de defeitos conhecidos no relatório.
- **DoD por tarefa:** requisito implementado e ligado, validações/permissões testadas, tipos/lint limpos, migração reversível quando aplicável, documentação/decisão atualizadas, resultado real reportado (nunca «passou» por presunção).
- Severidade: **crítica** = perda/divulgação de dados, dinheiro errado, sobre-lotação, demo impossível; **maior** = fluxo principal quebrado; **menor** = cosmético/texto.
