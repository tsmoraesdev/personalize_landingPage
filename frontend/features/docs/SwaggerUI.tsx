"use client";

import Script from "next/script";

type SwaggerGlobal = { SwaggerUIBundle: (cfg: { url: string; dom_id: string }) => void };

export default function SwaggerUI() {
  return (
    <>
      <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css" />
      <div id="swagger-ui" />
      <Script
        src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"
        strategy="afterInteractive"
        onReady={() => (window as unknown as SwaggerGlobal).SwaggerUIBundle({ url: "/api/openapi", dom_id: "#swagger-ui" })}
      />
    </>
  );
}
