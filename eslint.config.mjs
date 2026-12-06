import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Fronteiras de camadas: frontend -> shared; backend -> shared; app/ (rotas) usa os dois.
const boundary = (from, patterns, message) => ({
  files: from,
  rules: { "no-restricted-imports": ["error", { patterns: patterns.map((group) => ({ group: [group], message })) }] },
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  boundary(["frontend/**/*.{ts,tsx}"], ["@/backend/*", "@/app/api/*"], "O frontend não pode importar o backend: use frontend/lib/api-client (HTTP)."),
  boundary(["shared/**/*.{ts,tsx}"], ["@/backend/*", "@/frontend/*", "@/app/*"], "shared/ é a base e não depende de nenhuma outra camada."),
  boundary(["backend/**/*.{ts,tsx}"], ["@/frontend/*"], "O backend não pode importar o frontend."),
  // As imagens do site são .webp estáticos já otimizados e usam parallax/tilt em <img>; next/image é opcional.
  { rules: { "@next/next/no-img-element": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
