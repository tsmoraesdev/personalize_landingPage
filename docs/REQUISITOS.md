# Rastreabilidade de requisitos

| Requisito | Onde está | Teste |
|---|---|---|
| RF01/RF02 landing responsiva | `frontend/components/*`, `app/globals.css` | visual |
| RF03/RF04 lead + validação | `app/api/leads`, `shared/validation.ts` | `tests/validation.test.ts` |
| RF05/RF06 gerar e enviar OTP | `backend/services/otp.ts`, `backend/integrations/mail.ts` | `tests/otp.test.ts` |
| RF07 expiração · RF08 tentativas · RF09 uso único · RF10 reenvio · RF11 verificação | `otp.ts` | `tests/otp.test.ts` |
| RF12 WhatsApp | `shared/site.ts` | — |
| Carrinho (vários itens) | `CheckoutProvider.tsx`, `CartDrawer.tsx`, `orders.ts` (`buildCart`), `db/migrations/002_cart.sql` | `tests/cart.test.ts` |
| RF13 pedido · RF14 estados | `services/orders.ts`, `payments.ts` | `tests/payments.test.ts` |
| RF15/RF16 Mercado Pago | `services/mercadopago.ts` | `tests/payments.test.ts` |
| RF17/RF18 webhook + validação na API | `app/api/webhooks/mercadopago`, `payments.ts` | `tests/payments.test.ts` |
| RF19 e-mail + PDF | `confirmation.ts`, `pdf.ts` | `tests/payments.test.ts` |
| RF20 área admin | `app/admin/*`, `app/api/admin/*` | manual |
| RF21 analytics | `frontend/lib/analytics.ts`, `frontend/components/Analytics.tsx` | manual (GA DebugView) |
| RN01 pagamento só com e-mail verificado | `orders.ts` | "bloqueia pagamento sem e-mail verificado" |
| RN06–RN09 webhook/idempotência/valor/e-mail | `payments.ts`, `confirmation.ts` | idem |
| RNF03 hash do OTP · RNF04 env · RNF05 erros | `otp.ts`, `env.ts`, `http.ts` | `tests/otp.test.ts` |
| RNF08/09 Docker | `Dockerfile`, `docker-compose.yml` | CI (build) |
