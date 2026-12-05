# Personalize — Landing Page de Vendas com Pagamento Online

Projeto Integrador (IFAM Campus Parintins) — **Projeto 1: Landing Page de Vendas**.
Venda de agendas personalizadas: landing page → cadastro do lead → verificação de e-mail por código (OTP) → pedido → pagamento no Mercado Pago → confirmação automática por webhook, e-mail com PDF e WhatsApp.

## Tecnologias
Next.js 16 (App Router) · React 19 · TypeScript · **MySQL 8** (`mysql2`) · Mercado Pago (Checkout Pro) · Nodemailer (SMTP) · PDFKit · Vitest · Docker / Docker Compose · GitHub Actions · GA4 + Microsoft Clarity · Discord (alertas) · Google Drive (logs).

## Requisitos
Node.js 22 (LTS) e MySQL 8 — **ou** apenas Docker.

## Executar com Docker (recomendado)
```bash
cp .env.example .env        # ajuste os valores (ver docs/SERVICOS-EXTERNOS.md)
docker compose up --build   # app em http://localhost:3000 (+ MySQL; migrations automáticas)
docker compose --profile prod up --build app-prod   # imagem de produção em :3001
```

## Executar sem Docker
```bash
npm install
cp .env.example .env.local     # DATABASE_URL apontando para o seu MySQL
npm run db:migrate             # cria as tabelas
npm run dev                    # http://localhost:3000
```
Sem SMTP configurado (`MAIL_DRIVER=console`) o e-mail com o código OTP é impresso no terminal.

## Variáveis de ambiente
Todas documentadas em [`.env.example`](.env.example). Nenhum segredo fica no código (RNF04). Principais: `DATABASE_URL`, `SESSION_SECRET`, `OTP_PEPPER`, `SMTP_*`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `ADMIN_PASSWORD`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_CLARITY_ID`, `DISCORD_WEBHOOK_URL`, `GOOGLE_*`, `CRON_SECRET`.

## Scripts
| Comando | O que faz |
|---|---|
| `npm run dev` / `build` / `start` | desenvolvimento / build / produção |
| `npm run lint` · `npm run typecheck` | qualidade estática |
| `npm test` | testes (precisam de MySQL em `TEST_DATABASE_URL`, padrão `personalize_test`) |
| `npm run db:migrate` | aplica `db/migrations/*.sql` |

## Fluxo e regras
1. `POST /api/leads` — valida (front e back) e grava o lead; abre sessão em cookie HttpOnly assinado.
2. `POST /api/email/send-code` — OTP de 6 dígitos, validade 5 min, guardado apenas como HMAC; reenvio invalida o anterior (30 s de intervalo, 5/hora).
3. `POST /api/email/verify` — máx. 5 tentativas, uso único, expira.
4. **Carrinho** (várias agendas, quantidades 1–10, salvo no navegador) → `POST /api/payments` — **só com e-mail verificado**; envia só produtos e quantidades, o servidor calcula o total pelo catálogo; cria pedido `PENDENTE` com seus itens (`order_items`) + preferência no Mercado Pago. O WhatsApp fica só para quem quer uma **personalização específica**.
5. `POST /api/webhooks/mercadopago` — valida `x-signature`, **consulta o pagamento na API do MP**, confere pedido e valor e atualiza o status de forma **idempotente** (`PENDENTE → PAGO/CANCELADO`). Só então envia o e-mail com PDF (uma vez).
6. `/pedido/[id]` — mostra o status real (consulta o backend), comprovante em PDF e botão de confirmação por WhatsApp.

Rastreabilidade completa (RF/RN → código → teste): [`docs/REQUISITOS.md`](docs/REQUISITOS.md).

## Painel administrativo
`/admin` (senha em `ADMIN_PASSWORD`): dashboard com KPIs e gráficos (funil, leads/pedidos/receita por dia, vendas por produto), listas de pedidos (filtro por status) e leads, logs, e exportação CSV.

## Documentação da API
Swagger UI em **`/api-docs`** (especificação em `/api/openapi`).

## Observabilidade
- Logs estruturados em JSON (stdout) + tabela `event_logs`; segredos e OTP nunca são logados.
- Erros → alerta no **Discord** (`DISCORD_WEBHOOK_URL`) e `instrumentation.ts` captura erros não tratados.
- Logs → **Google Drive** via `/api/cron/export-logs` (agendado em `vercel.json`, header `Authorization: Bearer $CRON_SECRET`).
- Eventos de funil no **GA4** e **Clarity**: `visualizou_produto`, `clicou_whatsapp`, `enviou_formulario`, `email_verificado`, `iniciou_checkout`, `compra_concluida`.
- `GET /api/health` para monitoramento.

## Segurança (resumo)
Cookies HttpOnly/SameSite/Secure assinados com HMAC · OTP em HMAC com pepper · rate limit em leads/OTP/login · consultas parametrizadas · validação no backend · CSP e cabeçalhos de segurança (`next.config.ts`) · erros sem detalhes internos · valores definidos no servidor · webhook assinado e revalidado na API do MP · CSV protegido contra injeção de fórmula · `.env` fora do git.

## Testes e CI
Vitest (OTP, validação, pedidos, regras de status, webhook idempotente, valor divergente, assinatura). GitHub Actions (`.github/workflows/ci.yml`): lint → typecheck → migrate → testes → build → build Docker.

## Deploy e serviços externos
Passo a passo (Mercado Pago, SMTP, GA4, Clarity, Discord, Drive, Railway/Render/VPS): [`docs/SERVICOS-EXTERNOS.md`](docs/SERVICOS-EXTERNOS.md).

## Estrutura
Arquitetura em camadas (detalhes e regras em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md)):
```
app/          ROTEAMENTO do Next: páginas e route handlers FINOS (app/api/*) — só ligam HTTP aos serviços
frontend/     UI: components/, features/{cart,checkout,order,admin,docs}, lib/ (api-client, analytics)
backend/      servidor: config/ (env), infra/ (db, logger, http, sessão, rate-limit),
              services/ (regras de negócio), integrations/ (Mercado Pago, e-mail, PDF, Drive), docs/ (OpenAPI)
shared/       contratos puros usados pelos dois lados: types, validation, catalog, format, site
db/migrations esquema MySQL
tests/        testes automatizados (MySQL real)
docs/         arquitetura, backlog, requisitos, serviços externos
```

