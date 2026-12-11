# VOLUME VIII — Segurança, Privacidade e RGPD

> Nota: este volume é especificação técnica. Não é aconselhamento jurídico; retenção, idade de elegibilidade e textos legais exigem validação com orientador/jurista antes de produção real (Volume XIII).

## 1. Modelo de ameaças (resumo STRIDE)

| Ameaça | Exemplo | Controlos |
|---|---|---|
| Spoofing | Roubo de refresh token | Tokens opacos com hash, rotação, revogação, secure store mobile |
| Tampering | Alterar quota/saldo pela UI | Servidor autoritativo, eventos append-only, transações |
| Repudiation | «Não declarei/paguei» | `PAYMENT_EVENTS` + `AUDIT_LOGS` com ator/tempo |
| Information disclosure | Admin vê recolha exata/finanças | Mascaramento DEC-024, minimização, logs sem PII |
| DoS/abuso | Reportes falsos, spam de pedidos | Rate-limit, TTL, denúncias, quotas, verificação de e-mail |
| Elevation | SUPORTE suspende conta | RBAC servidor + testes TC-ADM |

## 2. Controlos obrigatórios

- **Palavras-passe:** Argon2id (parâmetros atuais OWASP, rever no spike), nunca reversíveis nem em logs. **Sessões:** access JWT curto (15 min oposto v1.0) assinado com segredo rotacionável; refresh opaco rotativo com hash e família revogável.
- **Transporte/segredos:** HTTPS obrigatório fora de local; segredos só em env/secret manager do ambiente; `.env.example` sem valores; rotação documentada.
- **Validação/autorização:** DTO servidor + Zod partilhado; cada service verifica posse/papel; testes negativos obrigatórios nos endpoints sensíveis.
- **Rate-limit/backups:** limites em login/reset/upload/report/pagamentos; backup BD antes de demo pública e restore testado (não só agendado).
- **Mobile:** tokens em `expo-secure-store`; sem segredos no bundle; permissões pedidas no contexto (localização, notificações, fotos) com finalidade e alternativa manual.
- **Uploads/PDF:** validar MIME/extensão/tamanho; PDF gerado em memória/stream privado; nunca URL pública adivinhável.

## 3. Matriz RBAC

| Ação | USER dono | Passageiro aceite | Condutor | SUPORTE | ADMIN |
|---|---|---|---|---|---|
| Editar perfil/veículos próprios | ✔ | — | ✔ | ✘/mascarado | ✘* |
| Ver recolha exata de viagem | — | ✔ sua | ✔ | ✘ | ✘* |
| Aceitar reservas da sua viagem | — | — | ✔ | ✘ | ✘* |
| Declarar pagamento | — | ✔ sua | ✘ | ✘ | ✘ |
| Confirmar pagamento | — | ✘ | ✔ sua viagem | ✘ | ✘ |
| Moderar alerta/denúncia | denunciar | denunciar | denunciar | ✔ | ✔ |
| Suspender utilizador / gerir papéis | ✘ | ✘ | ✘ | ✘ | ✔ c/ motivo |
| Auditoria completa | ✘ | ✘ | ✘ | ✘ | ✔ |

\* ADMIN opera por procedimentos excecionais auditados; por omissão não vê dados pessoais desnecessários (DEC-008/024).

## 4. Inventário e retenção (proposta v1.0 — validar juridicamente)

| Categoria | Exemplos | Base minimização | Retenção proposta |
|---|---|---|---|
| Conta | e-mail, nome, foto | Necessário ao serviço | Até eliminação; anonimizar após |
| Sessões/tokens | refresh hash, dispositivos | Segurança | Expirados/revogados: purga 30 dias |
| Localização precisa | recolha, coords de paragem | Só contexto; nunca contínuo | Reservas antigas: reduzir a localidade 12 meses* |
| Viagens/pagamentos | quotas, eventos | Prova/auditoria partilha | 3 anos* pós-viagem, depois anonimizar financeiras identificáveis |
| Veículos/docs | matrícula, datas | Serviço do utilizador | Até eliminação do veículo/conta |
| RoadWatch | ponto, tipo, feedback | Segurança rodoviária | Expirados: 90 dias agregados sem autor* |
| Admin/auditoria | ações sensíveis | Responsabilidade | 3 anos* |
| Backups | cópia encriptada | Recuperação | Rotação 30 dias*; restore testado |

\* Prazos são **proposta operacional**, não conformidade legal declarada. Pseudonimização ≠ anonimização: enquanto houver chave de reversão, é dado pessoal.

## 5. Direitos e fluxos

- **Acesso/exportação:** RF-GEN-005 gera pacote JSON/CSV + PDF de resumos onde aplicável, só autenticado, com registo.
- **Eliminação:** confirmação com palavra-passe → revoga sessões → anonimiza USERS/perfil/foto/localizações precisas; preserva apenas o mínimo exigível (eventos financeiros anonimizados por ID irreversível) até validação jurídica em contrário. O utilizador vê o que fica e porquê antes de confirmar.
- **Retificação/oposição:** perfil editável; pagamentos/alertas disputados via evento de correção/moderacão — nunca edição silenciosa.
- **Consentimento:** permissões SO são consentimento técnico; finalidades (localização/push/marketing inexistente no MVP) separadas e revogáveis nas Definições.

## 6. Localização e RoadWatch — regras de exposição

1. Sem GPS: pesquisa manual equivalente. 2. FuelFinder: coordenada do dispositivo sai só para a consulta, não é guardada por omissão. 3. Viagens: público vê localidade; exata só a aceites. 4. RoadWatch: ponto é operacional público, autor/correlacões pessoais nunca. 5. Admin: nunca localização exata por omissão.

## 7. Incidentes e testes

Plano proporcional PAP: conter (revogar sessões/rotacionar segredo), avaliar âmbito por logs sem PII, registrar em `AUDIT_LOGS`/relatório interno, comunicar ao orientador/responsável conforme gravidade. Testes de segurança no Volume X incluem enumeração, escalada de privilégio, ausência de segredos em logs/bundle e restore de backup.
