import type { Metadata } from "next";
import SwaggerUI from "@/frontend/features/docs/SwaggerUI";

export const metadata: Metadata = { title: "API | Personalize", robots: { index: false } };

// Swagger UI carregado de CDN (a CSP desta rota libera unpkg.com — ver next.config.ts).
export default function ApiDocs() {
  return <SwaggerUI />;
}
