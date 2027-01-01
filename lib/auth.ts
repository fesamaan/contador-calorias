import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "contador";
/** Leva junto a senha do banco: com uma APP_PASSWORD fraca, dá para testar palpites só no login, que tem limite de tentativas. */
export const tokenFor = (password: string) => createHmac("sha256", `${password}\n${process.env.DATABASE_PASSWORD ?? ""}`).update("contador-calorias-v1").digest("hex");

export function same(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
