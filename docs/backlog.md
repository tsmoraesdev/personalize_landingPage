# Backlog (GitHub Project)

Cada linha abaixo vira uma *issue* (use `scripts/gh-bootstrap.sh`) com o milestone da semana.
Formato: `[Semana] título | labels | requisitos`.

## Semana 1 — Planejamento e infraestrutura
- [S1] Escolher produto e levantar requisitos | docs | —
- [S1] Prototipar fluxo e telas (landing, checkout, OTP) | docs, design | RF01, RF02
- [S1] Criar repositório, README e GitHub Project | infra | —
- [S1] Projeto Next.js + TypeScript + Tailwind | infra | RNF01, RNF07
- [S1] Dockerfile e Docker Compose (app + MySQL) | infra, docker | RNF08, RNF09

## Semana 2 — Landing Page e Leads
- [S2] Interface da landing page (hero, produtos, CTA) | frontend | RF01
- [S2] Responsividade desktop/tablet/mobile | frontend | RF02, RNF06
- [S2] Modelagem do banco MySQL + migrations | backend, banco | RNF02
- [S2] Formulário de lead com validação (frontend + backend) | frontend, backend | RF03, RF04
- [S2] POST /api/leads | backend | RF03
- [S2] Botões de WhatsApp com mensagem pré-definida | frontend | RF12

## Semana 3 — Segurança e OTP
- [S3] Geração de OTP de 6 dígitos | backend, segurança | RF05
- [S3] Envio de e-mail (SMTP) | backend | RF06
- [S3] Hash (HMAC) do código | segurança | RNF03
- [S3] Expiração, limite de tentativas, uso único | backend | RF07, RF08, RF09, RN02–RN04
- [S3] Reenvio invalidando o código anterior | backend | RF10, RN05
- [S3] Verificação de e-mail + UI do código | backend, frontend | RF11
- [S3] Testes automatizados do OTP | testes | seção 17

## Semana 4 — Pedidos e Pagamento
- [S4] Criação do pedido (valor definido no backend) | backend | RF13, RN08
- [S4] Estados PENDENTE/PAGO/CANCELADO | backend | RF14
- [S4] Bloquear pagamento sem e-mail verificado | backend | RN01
- [S4] Integração Mercado Pago (Checkout Pro, ambiente de testes) | backend | RF15, RF16
- [S4] Webhook: recebimento e assinatura | backend | RF18

## Semana 5 — Confirmação e integrações
- [S5] Webhook: validação na API do MP + atualização do pedido | backend | RF17, RN06
- [S5] Idempotência do webhook | backend | RN07
- [S5] E-mail de confirmação + PDF do comprovante | backend | RF19, RN09
- [S5] Página de retorno com status em tempo real | frontend | RF17
- [S5] Confirmação por WhatsApp | frontend | seção 19, item 21
- [S5] Tratamento de erros (RNF05) + testes de integração | backend, testes | RNF05

## Semana 6 — Produção e entrega
- [S6] Google Analytics 4 + eventos do funil | analytics | RF21
- [S6] Microsoft Clarity | observabilidade | seção 14
- [S6] Logs estruturados, alertas no Discord e exportação para o Drive | observabilidade | seção 14
- [S6] Área administrativa + dashboard com gráficos | frontend, backend | RF20
- [S6] Documentação da API (OpenAPI/Swagger) | docs | seção 18
- [S6] GitHub Actions (lint, testes, build) | ci | seção 15
- [S6] Revisão de segurança | segurança | RNF03–RNF05
- [S6] Deploy, testes finais, apresentação | deploy | seção 13
