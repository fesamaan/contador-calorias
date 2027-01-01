import "server-only";
import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

const store = globalThis as unknown as { __db?: Promise<Query> };

async function connect(): Promise<Query> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    // O pooler do Supabase em modo transação não aceita prepared statements.
    const local = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
    const sql = postgres(url, {
      prepare: false, max: 3, idle_timeout: 20, ssl: local ? false : "require",
      ...(process.env.DATABASE_PASSWORD ? { password: process.env.DATABASE_PASSWORD } : {}),
    });
    return async <T>(text: string, params: unknown[] = []) =>
      [...(await sql.unsafe(text, params as never[]))] as T[];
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
