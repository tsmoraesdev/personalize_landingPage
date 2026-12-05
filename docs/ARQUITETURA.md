# Arquitetura

Monolito modular em Next.js com **separação física e verificada** entre frontend e backend.

```
        ┌──────────── app/ (roteamento Next) ────────────┐
        │  pages (RSC)                 api/**/route.ts   │
        └─────┬───────────────────────────────┬──────────┘
              │ usa                           │ usa
        ┌─────▼──────┐   HTTP (fetch)   ┌─────▼──────────────────────────┐
        │ frontend/  │ ───────────────► │ backend/                       │
        │ components │                  │  services/  regras de negócio  │
        │ features   │                  │  integrations/ MP, e-mail, PDF │
        │ lib        │                  │  infra/  db, log, http, sessão │
        └─────┬──────┘                  │  config/ env                   │
              │                         └─────┬──────────────────────────┘
              └──────────► shared/ ◄──────────┘
                 types · validation · catalog · format · site
```

## Regras de dependência (impostas por ESLint — `npm run lint`)
| Camada | Pode importar | NÃO pode importar |
|---|---|---|
| `shared/` | nada além de libs | backend, frontend, app |
| `frontend/` | shared | backend, `app/api` (fala com o servidor só via `frontend/lib/api-client`) |
| `backend/` | shared | frontend |
| `app/` | todas | — (mantenha fino) |

Além disso, `backend/infra` e `backend/config` usam `import "server-only"`: o build **falha** se um Client Component importar esses arquivos.

## Responsabilidades
- **`app/api/**/route.ts`** — adaptador HTTP: valida entrada (`shared/validation`, código próprio sem dependências), chama um serviço, devolve JSON. Sem regra de negócio. Envolvido por `apiHandler` (requestId, erros padronizados, log).
- **`backend/services`** — casos de uso: `leads`, `otp`, `orders` (carrinho/checkout), `payments`, `confirmation`, `admin`. Dependem de `infra` e de *interfaces* de integrações.
- **`backend/integrations`** — adaptadores para o mundo externo (Mercado Pago atrás da interface `PaymentGateway`, SMTP, PDF, Google Drive). Trocáveis nos testes (`setGatewayForTests`).
- **`backend/infra`** — banco (`query/execute/withTransaction`), logger estruturado → `event_logs` + Discord, rate limit, cookies assinados, `AppError`.
- **`shared/`** — contratos sem efeitos colaterais: tipos, validação, catálogo de produtos (preço é recalculado no servidor), formatadores, links de WhatsApp.
- **`frontend/features`** — fatias de UI com estado próprio (carrinho em localStorage, checkout/OTP, status do pedido, gráficos do admin).

## Fluxo de compra (9 passos)
Visitante → Landing → Lead (`/api/leads`) → OTP (`/api/email/send-code`, `/verify`) → Carrinho/Compra (`/api/payments`) → Mercado Pago → Webhook (`/api/webhooks/mercadopago`, idempotente) → Pedido `PAGO` → E-mail com PDF (envio único por *claim* atômico).

## Decisões
- **Preço nunca vem do cliente** (RN08): o servidor remonta o carrinho a partir do catálogo.
- **Estados do pedido** mudam por `UPDATE` condicional (idempotência do webhook).
- **Gateway e e-mail por interface** para testar sem rede.
- **Para extrair o backend** como serviço separado: `backend/` e `shared/` não dependem de React/Next (só `app/` e `backend/infra/session.ts` (cookies) conhecem o Next); basta mover as rotas para um servidor HTTP e apontar `frontend/lib/api-client` para a nova URL.

## Camada de imersão (visual)
`frontend/features/immersion/Immersion.tsx` (poeira em canvas, luz do cursor, vinheta, grão, variáveis `--mx/--my/--scroll`, inclinação 3D `[data-tilt]` e botões magnéticos) e `frontend/components/ScrubText.tsx` (palavras que acendem com a rolagem). Só efeitos visuais; tudo é desligado com `prefers-reduced-motion` e os efeitos de cursor só rodam com mouse. O CSS está no fim de `app/globals.css`.
