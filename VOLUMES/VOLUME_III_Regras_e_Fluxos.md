# VOLUME III — Regras de Negócio e Fluxos

## 1. Convenções

Regras `RN-<área>-NN`: condição → resultado, exceções e teste. Dinheiro em cêntimos no servidor; exemplos em euros arredondados a 2 casas.

## 2. Regras de negócio

### Autenticação e conta
| ID | Regra | Exceção/Teste |
|---|---|---|
| RN-AUT-01 | Ações privadas exigem sessão válida e conta ativa/verificada conforme RF | Suspensa ⇒ 403; TC-AUT-03 |
| RN-AUT-02 | Palavra-passe só como hash Argon2id; tokens de sessão/reset só hash na BD | Nunca logar segredos; TC-AUT-04 |
| RN-AUT-03 | Refresh rotativo: cada uso invalida o anterior; revogação derruba a família | Logout/revogar dispositivo = imediato; TC-AUT-02 |
| RN-AUT-04 | Utilizador só acede/edita recursos próprios, salvo participantes numa viagem e papéis admin | 403/404 conforme política anti-enumeração de Vol. VII |

### Viagens e reservas públicas
| ID | Regra |
|---|---|
| RN-RID-01 | Condutor não pode pedir lugar na própria viagem; um pedido ativo por utilizador/viagem |
| RN-RID-02 | Aceites por **troço** ≤ lugares do troço. Aceitar bloqueia `RIDES`, valida e grava na mesma transação; pedidos pendentes não reservam capacidade |
| RN-RID-03 | Capacidade por troço: passageiro ocupa todos os troços entre embarque e desembarque escolhidos; lugares de troços não sobrepostos podem ser reutilizados |
| RN-RID-04 | Só o condutor edita/cancela a viagem; só o passageiro cancela o seu pedido/reserva (ADMIN só com motivo auditado) |
| RN-RID-05 | Cancelamento exige motivo, regista autor/data, notifica afetados, liberta troços e cria nova versão de custo; nunca apaga |
| RN-RID-06 | Pedido pendente expira na partida (e opcionalmente antes); expirado não pode ser aceite |
| RN-RID-07 | Recolha exata só visível a condutor e aceites; pesquisa pública usa localidade/zona |
| RN-RID-08 | Sem camada social no MVP (DEC-018/026): todas as viagens publicadas são públicas; favoritos não alteram acesso |

### Custos
| ID | Regra |
|---|---|
| RN-CST-01 | Combustível estimado do troço = `(km/100) × consumo L/100km × preço €/L`. Se faltar consumo ou preço, exige declaração do condutor rotulada ou bloqueia estimativa fiável com aviso |
| RN-CST-02 | Omisso: proporcional aos km do participante em cada troço. Igual/personalizada só por escolha registada na criação/antes dos aceites |
| RN-CST-03 | Portagem de troço atribuída a ocupantes desse troço (incl. condutor se incluído); portagem global rateada por km-participante (DEC-027) |
| RN-CST-04 | `driver_included=true` por omissão; alterável antes do 1.º aceite; depois disso só nova versão com consentimento dos afetados via recusa/cancelamento — nunca silenciosa |
| RN-CST-05 | Cada edição/cancelamento/desistência gera `COST_ESTIMATES.version+1`; quotas confirmadas como pagas não mudam — diferença vai para correção manual auditada |
| RN-CST-06 | Arredondamento ao cêntimo por quota; resíduo (≤ nº quotas × 0,005 €) atribuído ao condutor e mostrado |

**Exemplo A — troço único proporcional.** 200 km, consumo 6,5 L/100km, preço 1,80 €/L, portagens 12 €. Combustível = 2×6,5×1,80 = **23,40 €**; total = **35,40 €**. Condutor + 2 passageiros, condutor incluído: 35,40/3 = **11,80 €** cada.

**Exemplo B — paragens (o caso que o modelo por troços resolve).** Origem→A 100 km, A→Destino 100 km; portagem de 10 € só no 2.º troço; combustível 8 L×1,80 = 14,40 € (7,20 €/troço). P1 viaja nos dois troços, P2 só no 2.º, condutor incluído.
Troço 1 (condutor+P1): custo 7,20 ⇒ 3,60 cada. Troço 2 (condutor+P1+P2): 7,20+10=17,20 ⇒ 5,733… cada. **P1 = 3,60+5,73 = 9,33 €; P2 = 5,73 €; condutor = 9,33 €.** Soma 24,39 ≈ 24,40 (resíduo de arredondamento ao condutor, RN-CST-06).

**Exemplo C — desistência.** No exemplo B, se P2 desiste antes da partida: nova versão com troço 2 dividido só condutor+P1 ⇒ cada paga 3,60+8,60=12,20 €. A versão anterior (P2=5,73) fica legível no histórico; nenhum pagamento confirmado é alterado.

### Pagamentos registados
| ID | Regra |
|---|---|
| RN-PAG-01 | Valor é registo de partilha externa e estimativa acordada — nunca cobrança na app |
| RN-PAG-02 | Passageiro declara → `DECLARED`; condutor confirma `PAID`, aceita parcial `PARTIAL` ou recusa com motivo; estados derivados de `PAYMENT_EVENTS` |
| RN-PAG-03 | Parciais acumulam por reserva: `received = Σ confirmados`; `outstanding = expected − received` (nunca negativo sem evento de correção) |
| RN-PAG-04 | Correção/cancelamento exige motivo e cria evento; edição direta de saldo é proibida |
| RN-PAG-05 | Métodos permitidos: `money`, `mb_way`, `transfer`, `demo_card`, `other`; rejeitar campos/texte com IBAN/cartão (validação + aviso RN-PAG-05) |

### Garagem, abastecimentos e consumo
| ID | Regra |
|---|---|
| RN-GAR-01 | Veículo só pelo proprietário (MVP); passageiro/condutor usam ficha própria/emprestada |
| RN-GAR-02 | Litros = valor total ÷ preço/L (vigente ou declarado, fonte gravada no registo) |
| RN-GAR-03 | Consumo oficial só full-to-full: entre dois abastecimentos completos consecutivos, litros adquiridos no intervalo ÷ km ×100. Intervalos parciais geram apenas estimativa fraca sinalizada |
| RN-GAR-04 | Odómetro monotónico por veículo; retrocesso só por correção com motivo/auditoria |
| RN-GAR-05 | Lembrete dispara quando `data≥alvo OR km≥alvo` (se ambos definidos); sugestões nunca substituem a data do utilizador |
| RN-GAR-06 | IPO/IUC/seguro são datas inseridas, não verificação oficial; UI rotula «não verificado» |

**Exemplo consumo:** depósito completo aos 10 000 km; enche de novo aos 10 600 km com 39 L ⇒ 39/600×100 = **6,5 L/100km**. (Os 39 L são o que entrou para reencher — método full-to-full.)

### FuelFinder
| ID | Regra |
|---|---|
| RN-FUEL-01 | Todo o preço guarda `source`, `fetched_at`, combustível e unidade; DEMO nunca se mistura com fonte real |
| RN-FUEL-02 | Idade > limiar configurado (omissão 24 h v1.0) ⇒ selo «antigo»; sem preço ⇒ «desconhecido», ordenação coloca-o depois dos conhecidos quando ordena por preço |
| RN-FUEL-03 | Falha da fonte: servir cache com idade ou indisponibilidade; nunca fabricar preço |

### RoadWatch (MVP-lite)
| ID | Regra |
|---|---|
| RN-RDW-01 | Reporte: autor registado verificado, tipo e ponto obrigatórios, descrição opcional sem PII |
| RN-RDW-02 | TTL por tipo: trânsito 4h; acidente/corte 12h; obstrução/obra/perigo 24h. Expirado sai dos ativos |
| RN-RDW-03 | Autor não confirma o próprio alerta. Confirmar/resolver: 1 voto/utilizador/alerta/tipo |
| RN-RDW-04 | Resolvido por: autor, moderador, ou ≥3 «já não existe» de utilizadores distintos. Denunciado ⇒ fila de moderação; removido só por ADMIN/SUPORTE com motivo |
| RN-RDW-05 | Duplicado provável (<100 m, mesmo tipo, ativo) é sugerido como confirmação em vez de novo reporte |
| RN-RDW-06 | Autor nunca é exposto publicamente; ponto rodoviário é dado operacional, não localização pessoal |

### DriveSmart, notificações, admin, histórico
- **RN-DS-01:** recomendação só com dados mínimos (ex.: ≥3 intervalos full-to-full) e sempre com dados/regra/impacto/limitação; poupança = estimativa documentada.
- **RN-NOT-01:** categoria desligada ⇒ sem push; segurança de conta e aceitação/cancelamento de viagem mantêm inbox. **RN-NOT-02:** máximo 1 lembrete de pagamento/janela (7 dias omissão).
- **RN-ADM-01:** SUPORTE com máscara; ADMIN com motivo. **RN-ADM-02:** toda a ação sensível grava `AUDIT_LOGS` (autor, alvo, antes/depois resumidos sem segredos, motivo, IP).
- **RN-HIS-01:** histórico é projeção de eventos/versões (pagamentos, custos, cancelamentos, correções); apagar recurso operacional nunca apaga a trilha dentro do prazo de retenção (Vol. VIII).

## 3. Máquinas de estado

```mermaid
stateDiagram-v2
  [*] --> SCHEDULED
  SCHEDULED --> CANCELLED: condutor cancela
  SCHEDULED --> COMPLETED: partida/hora passa + condutor conclui
  note right of SCHEDULED: BOOKINGS REQUESTED ACCEPTED REJECTED EXPIRED CANCELLED
```

```mermaid
stateDiagram-v2
  [*] --> DECLARED: passageiro declara
  DECLARED --> PAID: condutor confirma total
  DECLARED --> PARTIAL: confirma parcial
  PARTIAL --> PAID: declara+confirma resto
  DECLARED --> REJECTED: condutor recusa c/ motivo
  PAID --> CORRECTED: evento de correção
  PARTIAL --> CORRECTED: evento de correção
  note right of PAID: Saldo derivado dos eventos; nunca editar saldo.
```

```mermaid
stateDiagram-v2
  [*] --> ACTIVE: reporte
  ACTIVE --> RESOLVED: autor/moderador/3 votos
  ACTIVE --> EXPIRED: TTL
  ACTIVE --> REMOVED: moderacao
  ACTIVE --> FLAGGED: denuncia (continua ou suspenso na fila)
  FLAGGED --> ACTIVE: mantido
  FLAGGED --> REMOVED: removido
```

## 4. Fluxos principais

```mermaid
sequenceDiagram
  participant P as Passageiro
  participant API as API
  participant DB as PostgreSQL
  P->>API: POST /rides/:id/bookings/request
  API->>DB: cria REQUESTED (sem ocupar lugares)
  API-->>P: 201 pedido
  Note over API,DB: condutor aceita
  API->>DB: BEGIN; lock RIDES; valida troços; ACCEPTED; COMMIT
  API-->>P: notificação de aceitação + custo do troço
```

```mermaid
flowchart TD
  A[Declarar pagamento] --> B{Condutor confirma?}
  B -->|total| C[PAID]
  B -->|parcial| D[PARTIAL]
  B -->|recusa c/ motivo| E[REJECTED]
  D --> A
  C --> F[Evento auditoria + PDF]
  E --> F
```

Falhas tratadas em todos os fluxos: sem rede (retry seguro em ações idempotentes), sem permissão de localização (manual), fonte externa em baixo (cache/indisponibilidade), sessão expirada (refresh uma vez, depois login).
