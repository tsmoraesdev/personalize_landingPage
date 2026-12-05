import "server-only";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader } from "mysql2/promise";
import { env } from "@/backend/config/env";

// Um pool por processo (reaproveitado no hot reload do Next em desenvolvimento).
const globalForDb = globalThis as unknown as { __personalizePool?: Pool };

export function getPool(): Pool {
  if (!globalForDb.__personalizePool) {
    globalForDb.__personalizePool = mysql.createPool({
      uri: env.databaseUrl,
      waitForConnections: true,
      connectionLimit: Number(process.env.DATABASE_POOL_SIZE ?? 10),
      timezone: "Z", // datas sempre em UTC
      charset: "utf8mb4",
      ssl: env.databaseSsl ? { rejectUnauthorized: true } : undefined,
      connectTimeout: 10_000,
    });
  }
  return globalForDb.__personalizePool;
}

type Executor = Pick<Pool | PoolConnection, "query">;

/** SELECT: retorna as linhas. Usa placeholders `?` (sempre parametrizado). */
export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  conn: Executor = getPool(),
): Promise<T[]> {
  const [rows] = await conn.query(sql, params);
  return rows as T[];
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  conn: Executor = getPool(),
): Promise<T | null> {
  const rows = await query<T>(sql, params, conn);
  return rows[0] ?? null;
}

/** INSERT/UPDATE/DELETE: retorna insertId e affectedRows. */
export async function execute(
  sql: string,
  params: unknown[] = [],
  conn: Executor = getPool(),
): Promise<ResultSetHeader> {
  const [result] = await conn.query(sql, params);
  return result as ResultSetHeader;
}

/** Executa `fn` dentro de uma transação (commit ao final, rollback se lançar). */
export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
}

export async function closePool(): Promise<void> {
  if (globalForDb.__personalizePool) {
    await globalForDb.__personalizePool.end();
    globalForDb.__personalizePool = undefined;
  }
}

/** MariaDB devolve colunas JSON como texto; MySQL já devolve objeto. */
export function parseJson<T = unknown>(value: unknown): T | null {
  if (value == null) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }
  return value as T;
}
