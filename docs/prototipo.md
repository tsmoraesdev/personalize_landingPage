# Protótipo e fluxo da aplicação

## Fluxo de compra

```mermaid
flowchart LR
  A[Visitante] --> B[Landing page]
  B -->|Comprar agora| C[Formulário de lead<br/>nome, e-mail, WhatsApp]
  B -->|WhatsApp| W[(wa.me com mensagem pronta)]
  C --> D[Código OTP por e-mail<br/>6 dígitos, 5 min, 5 tentativas]
  D -->|e-mail verificado| E[Revisão do pedido]
  E --> F[Mercado Pago<br/>Checkout Pro]
  F --> G[Webhook no backend]
  G -->|valida na API do MP| H{Pagamento aprovado?}
  H -->|sim| I[Pedido PAGO]
  H -->|cancelado| J[Pedido CANCELADO]
  I --> K[E-mail + PDF do comprovante]
  I --> L[Confirmação por WhatsApp]
```

## Wireframes (checkout em modal)

```
┌───────────────────────────────┐  ┌───────────────────────────────┐  ┌───────────────────────────────┐
│ ✕   1 Dados · 2 Código · 3 Pg │  │ ✕   1 Dados · 2 Código · 3 Pg │  │ ✕   1 Dados · 2 Código · 3 Pg │
│ Agenda Gryffindor  R$ 89,90   │  │ Enviamos um código para       │  │ ✔ E-mail verificado           │
│                               │  │ voce@email.com                │  │                               │
│ Nome       [______________]   │  │                               │  │ Agenda Gryffindor             │
│ E-mail     [______________]   │  │  [5][8][3][9][2][1]           │  │ Total          R$ 89,90       │
│ WhatsApp   [______________]   │  │                               │  │                               │
│                               │  │ Expira em 04:32               │  │ [ Ir para o pagamento → ]     │
│ [ Continuar → ]               │  │ Reenviar código · Voltar      │  │ Pagamento seguro Mercado Pago │
└───────────────────────────────┘  └───────────────────────────────┘  └───────────────────────────────┘
```

## Regras de design
- Tema escuro, fontes Fraunces (títulos) e Outfit (texto), cores `--lilac` e `--cyan` (ver `app/globals.css`).
- Mobile-first: modal ocupa a tela inteira em telas pequenas; botão fixo de WhatsApp no rodapé.
