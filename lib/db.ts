import "server-only";
import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

const store = globalThis as unknown as { __db?: Promise<Query> };

async function connect(): Promise<Query> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const { attachDatabasePool } = await import("@vercel/functions");
    const { hostname, port, username, password, pathname } = new URL(url);
    const local = ["localhost", "127.0.0.1"].includes(hostname);
    // Uma consulta por vez em cada conexão, sem prepared statements, como pede o pooler do Supabase
    // em modo transação. Os limites fazem uma conexão travada virar erro em vez de espera sem fim.
    const pool = new Pool({
      host: hostname, port: Number(port || 5432), user: username, database: pathname.slice(1),
      password: process.env.DATABASE_PASSWORD || decodeURIComponent(password),
      ssl: local ? false : { rejectUnauthorized: false },
      max: 3, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 8_000, query_timeout: 8_000,
    });
    pool.on("error", (e) => console.error("Conexão ociosa com o banco caiu", e.message));
    attachDatabasePool(pool);
    return async <T>(text: string, params: unknown[] = []) => (await pool.query(text, params)).rows as T[];
  }
  if (process.env.NODE_ENV === "production" && !process.env.LOCAL_DB_DIR) {
    throw new Error("DATABASE_URL não configurada");
  }
  const dir = process.env.LOCAL_DB_DIR || ".data/pg";
  await mkdir(path.dirname(dir), { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite(dir);
  const migrations = path.join(process.cwd(), "supabase/migrations");
  for (const file of (await readdir(migrations)).sort()) await pg.exec(await readFile(path.join(migrations, file), "utf8"));
  await pg.exec("set search_path = calorias");
  return async <T>(text: string, params: unknown[] = []) => (await pg.query<T>(text, params)).rows;
}

export function db(): Promise<Query> {
  store.__db ??= connect().catch((e) => {
    store.__db = undefined;
    throw e;
  });
  return store.__db;
}
