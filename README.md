# Personalize — Landing Page de Vendas

Projeto Integrador (IFAM Campus Parintins) — Projeto 1: Landing Page de Vendas com Pagamento Online.
Landing page de agendas personalizadas.

## Tecnologias
Next.js, React, TypeScript, CSS.

## Requisitos para execução
Node.js (versão LTS) ou Docker.

## Executar
```bash
npm install
npm run dev
```
Acesse http://localhost:3000.

## Docker
```bash
docker compose -f compose.yaml up --build
```

## Estrutura
- `app/components/` — seções da página (Header, Hero, AgendaStack, Products…)
- `app/data/products.ts` — produtos, preços e benefícios
- `app/lib/config.ts` — WhatsApp, Instagram e funções auxiliares

## Variáveis de ambiente
Copie `.env.example` para `.env.local`.

## Status
- [x] Landing page responsiva (RF01, RF02, RF12)
- [ ] Cadastro de leads + banco de dados
- [ ] OTP por e-mail
- [ ] Pedidos + Mercado Pago + webhook
- [ ] Analytics, observabilidade, CI/CD, testes, deploy
