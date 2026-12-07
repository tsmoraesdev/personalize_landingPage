import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Content-Security-Policy (RNF05 / revisão de segurança).
// 'unsafe-inline' em script-src é necessário para os scripts inline do Next.js e do GA4/Clarity
// (sem nonce). Todo o resto é restrito às origens realmente usadas pela aplicação.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://www.clarity.ms https://scripts.clarity.ms`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.clarity.ms https://c.bing.com",
  "frame-src https://www.instagram.com",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

// A documentação (/api-docs) carrega o Swagger UI de um CDN.
const docsCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://unpkg.com",
  "style-src 'self' 'unsafe-inline' https://unpkg.com",
  "img-src 'self' data: https:",
  "font-src 'self' data: https://unpkg.com",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const baseHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Gera .next/standalone: imagem Docker enxuta (ver Dockerfile).
  // No Vercel (variável VERCEL=1) o próprio Vercel empacota a aplicação; "standalone" aí quebra o build.
  output: process.env.VERCEL ? undefined : "standalone",
  poweredByHeader: false,
  // mysql2 e pdfkit usam recursos do Node (fontes .afm, net) que não devem ser empacotados.
  serverExternalPackages: ["mysql2", "pdfkit", "nodemailer"],
  async headers() {
    return [
      { source: "/((?!api-docs).*)", headers: [...baseHeaders, { key: "Content-Security-Policy", value: csp }] },
      { source: "/api-docs", headers: [...baseHeaders, { key: "Content-Security-Policy", value: docsCsp }] },
      // Páginas e APIs com dados de pedidos/admin nunca devem ir para cache.
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
