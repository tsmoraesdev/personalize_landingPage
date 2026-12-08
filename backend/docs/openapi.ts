// Especificação OpenAPI 3 da API (exibida em /api-docs via Swagger UI).
const err = { description: "Erro", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } };
const json = (schema: unknown) => ({ "application/json": { schema } });

export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "Personalize — API",
    version: "1.0.0",
    description:
      "API da landing page de vendas. Fluxo: POST /leads → POST /email/send-code → POST /email/verify → POST /payments → pagamento no Mercado Pago → webhook confirma o pedido.",
  },
  tags: [{ name: "Compra" }, { name: "Webhook" }, { name: "Admin" }, { name: "Infra" }],
  paths: {
    "/api/leads": {
      post: {
        tags: ["Compra"], summary: "Cadastra o lead e abre a sessão do comprador (cookie pz_lead)",
        requestBody: { required: true, content: json({ $ref: "#/components/schemas/LeadInput" }) },
        responses: { "201": { description: "Lead criado" }, "200": { description: "Lead existente atualizado" }, "400": err, "429": err },
      },
      get: { tags: ["Admin"], summary: "Lista leads", security: [{ adminCookie: [] }], responses: { "200": { description: "OK" }, "401": err } },
    },
    "/api/assistant": {
      get: { tags: ["Atendente"], summary: "Informa se o atendente de IA está ativo", responses: { "200": { description: "{ enabled }" } } },
      post: {
        tags: ["Atendente"], summary: "Pergunta ao atendente de IA (só catálogo e FAQ)",
        description: "Histórico de até 10 mensagens de 500 caracteres. Limites: 6/min e 40/h por IP; teto diário global.",
        requestBody: { required: true, content: json({ type: "object", required: ["messages"], properties: { messages: { type: "array", items: { type: "object", properties: { role: { type: "string", enum: ["user", "assistant"] }, content: { type: "string", example: "Posso comprar duas agendas?" } } } } } }) },
        responses: { "200": { description: "{ reply }" }, "400": err, "429": err, "502": err, "503": err },
      },
    },
    "/api/email/send-code": {
      post: { tags: ["Compra"], summary: "Gera e envia (ou reenvia) o OTP de 6 dígitos por e-mail", description: "Validade 5 min; reenvio invalida o anterior; intervalo mínimo 30 s; máx. 5 códigos/hora.", responses: { "200": { description: "Código enviado" }, "401": err, "429": err, "502": err } },
    },
    "/api/email/verify": {
      post: {
        tags: ["Compra"], summary: "Confere o OTP e marca o e-mail como verificado",
        description: "Máx. 5 tentativas; código de uso único.",
        requestBody: { required: true, content: json({ type: "object", required: ["code"], properties: { code: { type: "string", example: "123456" } } }) },
        responses: { "200": { description: "E-mail verificado" }, "400": err, "410": err, "429": err },
      },
    },
    "/api/payments": {
      post: {
        tags: ["Compra"], summary: "Cria o pedido (carrinho com vários itens) e a preferência do Mercado Pago",
        description: "Exige e-mail verificado (403 caso contrário). Só produtos e quantidades (1–10 por produto, até 10 produtos) são aceitos; preços e total vêm do catálogo do servidor.",
        requestBody: { required: true, content: json({ type: "object", required: ["items"], properties: { items: { type: "array", items: { type: "object", required: ["productSlug"], properties: { productSlug: { type: "string", example: "agenda-gryffindor" }, quantity: { type: "integer", minimum: 1, maximum: 10, example: 2 } } } } } }) },
        responses: { "200": { description: "URL do checkout" }, "403": err, "404": err, "502": err },
      },
    },
    "/api/payments/pix": {
      post: {
        tags: ["Compra"], summary: "Gera o QR Code Pix do carrinho",
        description: "Exige e-mail verificado. Preço e total vêm do catálogo do servidor. O CPF é enviado ao Mercado Pago e não é guardado. O pedido só vira PAGO pelo webhook; consulte GET /api/orders/{publicId} para acompanhar.",
        requestBody: { required: true, content: json({ type: "object", required: ["items", "cpf"], properties: { cpf: { type: "string", example: "123.456.789-09" }, items: { type: "array", items: { type: "object", required: ["productSlug"], properties: { productSlug: { type: "string", example: "agenda-gryffindor" }, quantity: { type: "integer", minimum: 1, maximum: 10, example: 1 } } } } } }) },
        responses: { "200": { description: "Pedido e Pix (qrCode, qrCodeBase64, expiresAt)" }, "400": err, "403": err, "429": err, "502": err },
      },
    },
    "/api/orders/{publicId}": {
      get: { tags: ["Compra"], summary: "Status do pedido (público, pelo id secreto)", parameters: [{ name: "publicId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "Pedido" }, "404": err } },
    },
    "/api/orders/{publicId}/receipt": {
      get: { tags: ["Compra"], summary: "Comprovante em PDF (somente pedidos pagos)", parameters: [{ name: "publicId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "PDF" }, "409": err } },
    },
    "/api/orders": {
      get: { tags: ["Admin"], summary: "Lista de pedidos", security: [{ adminCookie: [] }], responses: { "200": { description: "OK" }, "401": err } },
    },
    "/api/webhooks/mercadopago": {
      post: { tags: ["Webhook"], summary: "Notificações de pagamento do Mercado Pago", description: "Valida x-signature, consulta o pagamento na API do MP e atualiza o pedido de forma idempotente.", responses: { "200": { description: "Recebido" }, "401": err, "500": err } },
    },
    "/api/admin/login": { post: { tags: ["Admin"], summary: "Login do administrador", requestBody: { required: true, content: json({ type: "object", required: ["password"], properties: { password: { type: "string" } } }) }, responses: { "200": { description: "Sessão criada" }, "401": err, "429": err } } },
    "/api/admin/logout": { post: { tags: ["Admin"], summary: "Encerra a sessão", responses: { "200": { description: "OK" } } } },
    "/api/admin/stats": { get: { tags: ["Admin"], summary: "Indicadores do dashboard", security: [{ adminCookie: [] }], parameters: [{ name: "days", in: "query", schema: { type: "integer", minimum: 7, maximum: 90 } }], responses: { "200": { description: "OK" }, "401": err } } },
    "/api/admin/export": { get: { tags: ["Admin"], summary: "CSV de leads ou pedidos", security: [{ adminCookie: [] }], parameters: [{ name: "type", in: "query", required: true, schema: { type: "string", enum: ["leads", "orders"] } }], responses: { "200": { description: "CSV" }, "401": err } } },
    "/api/cron/export-logs": { get: { tags: ["Infra"], summary: "Exporta logs novos para o Google Drive", security: [{ cronBearer: [] }], responses: { "200": { description: "OK" }, "401": err, "503": err } } },
    "/api/health": { get: { tags: ["Infra"], summary: "Saúde da aplicação e do banco", responses: { "200": { description: "ok" }, "503": { description: "banco indisponível" } } } },
  },
  components: {
    securitySchemes: {
      adminCookie: { type: "apiKey", in: "cookie", name: "pz_admin" },
      cronBearer: { type: "http", scheme: "bearer" },
    },
    schemas: {
      Error: { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, fields: { type: "object", additionalProperties: { type: "string" } }, requestId: { type: "string" } } } } },
      LeadInput: { type: "object", required: ["name", "email", "whatsapp"], properties: { name: { type: "string", example: "Maria Souza" }, email: { type: "string", format: "email" }, whatsapp: { type: "string", example: "(92) 99999-9999" } } },
    },
  },
};
