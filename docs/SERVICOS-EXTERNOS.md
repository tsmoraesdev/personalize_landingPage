# Configuração dos serviços externos e deploy

> Estes passos exigem contas suas; o código já está pronto para receber as chaves.

## 1. Mercado Pago (ambiente de testes)
1. developers.mercadopago.com.br → *Suas integrações* → criar aplicação (Checkout Pro).
2. Copie o **Access Token de teste** (`TEST-...`) → `MP_ACCESS_TOKEN`.
3. Crie usuários de teste (vendedor e comprador) e pague com os cartões de teste da documentação.
4. *Webhooks*: URL `https://SEU-DOMINIO/api/webhooks/mercadopago`, evento **Pagamentos**; copie a **chave secreta** → `MP_WEBHOOK_SECRET`.
5. Local: o MP não alcança `localhost`. Use um túnel (`ngrok http 3000` ou `cloudflared`) e coloque a URL https em `APP_URL`. Sem túnel, a página `/pedido/[id]` também confere o pagamento no backend ao ser aberta.

## 2. E-mail (SMTP)
Gmail: ative verificação em 2 etapas → crie uma **senha de app** → `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER`, `SMTP_PASS`, `MAIL_DRIVER=smtp`, `MAIL_FROM`. (Alternativas: Brevo, Resend SMTP, Mailtrap.)

## 3. Google Analytics 4 e Clarity
GA4: crie a propriedade → ID `G-XXXX` → `NEXT_PUBLIC_GA_ID`. Clarity: crie o projeto → ID → `NEXT_PUBLIC_CLARITY_ID`. São variáveis de **build** (no Docker, passe como build-args). Em GA4 > Admin > Eventos, marque `compra_concluida` como conversão.

## 4. Discord
Servidor → canal → Editar → Integrações → Webhooks → copiar URL → `DISCORD_WEBHOOK_URL`.

## 5. Google Drive (logs)
Pasta no Drive → ID da URL → `GOOGLE_DRIVE_FOLDER_ID`. Conta Gmail pessoal: use OAuth (Cloud Console → credenciais OAuth, gere o refresh token no OAuth Playground com escopo `drive.file`) → `GOOGLE_CLIENT_ID/SECRET/REFRESH_TOKEN`. Conta de serviço só funciona com Drive compartilhado. Defina `CRON_SECRET` (`openssl rand -hex 32`). O agendamento diário está em `vercel.json`; em outro host, use um cron chamando `curl -H "Authorization: Bearer $CRON_SECRET" https://SEU-DOMINIO/api/cron/export-logs`.

## 6. Deploy
Precisa de um MySQL gerenciado + a imagem Docker deste repositório.
- **Railway/Render**: crie o MySQL, o serviço Docker (Dockerfile, target `runner`), cadastre as variáveis do `.env.example`; `DATABASE_URL` do MySQL; `APP_URL` = domínio https. As migrations rodam no start do container.
- **VPS**: `docker compose --profile prod up -d --build app-prod` atrás de um proxy HTTPS (Caddy/Nginx).
- Em produção: `SESSION_SECRET` e `OTP_PEPPER` fortes (`openssl rand -hex 32`), `MAIL_DRIVER=smtp`, `ADMIN_PASSWORD` forte.

## 7. GitHub
`gh auth login` e `./scripts/gh-bootstrap.sh` cria milestones, labels e issues do `docs/backlog.md`. Adicione `PROJECT_NUMBER` para incluir no GitHub Project.

## 8. Atendente de IA (opcional)
1. Crie uma chave de API em console.anthropic.com e defina `ANTHROPIC_API_KEY` (só no servidor). Sem a chave, o botão "Dúvidas?" não aparece.
2. Opcional: `ASSISTANT_MODEL` (padrão `claude-haiku-5-5`) e `ASSISTANT_DAILY_LIMIT` (teto de respostas/dia, padrão 300 — controle de custo). Defina também um limite de gasto no painel do provedor.
3. Edite `shared/faq.ts` com as informações reais (prazo, frete, pagamento) — é tudo que o atendente sabe, além do catálogo.
4. Segurança: o atendente só lê catálogo + FAQ, não vê pedidos/clientes e não executa ações; entrada limitada (10 msgs × 500 caracteres), rate limit por IP (6/min, 40/h) e teto diário. Código: `backend/services/assistant.ts`, `backend/integrations/llm.ts`, `app/api/assistant`, `frontend/features/assistant`.
