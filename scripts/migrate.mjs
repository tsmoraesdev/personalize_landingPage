// Aplica as migrations de db/migrations/*.sql em ordem alfabética.
// JavaScript puro (sem TypeScript) para rodar também na imagem Docker de produção.
//
// Uso: npm run db:migrate (lê .env.local)  ou  DATABASE_URL=mysql://user:pass@host:3306/db node scripts/migrate.mjs
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const dir = path.join(path.dirname(fileURLToPath(
    import.meta.url)), "..", "db", "migrations");

// Local: lê .env.local / .env quando DATABASE_URL ainda não está definida
// (variáveis já definidas no ambiente, como no Docker/CI, têm prioridade).
if (!process.env.DATABASE_URL && typeof process.loadEnvFile === "function") {
    for (const file of[".env.local", ".env"]) {
        try {
            process.loadEnvFile(file);
        } catch {
            // arquivo inexistente: ignora
        }
    }
}
const url = process.env.DATABASE_URL;

if (!url) {
    console.error("[migrate] DATABASE_URL não definida.");
    process.exit(1);
}

async function connectWithRetry(retries = 30) {
    for (let i = 1; i <= retries; i++) {
        try {
            return await mysql.createConnection({
                uri: url,
                multipleStatements: true,
                timezone: "Z",
                ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
            });
        } catch (err) {
            if (i === retries) throw err;
            console.log(`[migrate] banco indisponível (${err.code ?? err.message}), tentativa ${i}/${retries}...`);
            await new Promise((r) => setTimeout(r, 2000));
        }
    }
}

const conn = await connectWithRetry();

try {
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(190) NOT NULL PRIMARY KEY,
    applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

    const [rows] = await conn.query("SELECT name FROM schema_migrations");
    const applied = new Set(rows.map((r) => r.name));
    const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
        if (applied.has(file)) continue;
        const sql = await readFile(path.join(dir, file), "utf8");
        console.log(`[migrate] aplicando ${file}`);
        await conn.query(sql);
        await conn.query("INSERT INTO schema_migrations (name) VALUES (?)", [file]);
    }
    console.log("[migrate] banco atualizado.");
} finally {
    await conn.end();
}