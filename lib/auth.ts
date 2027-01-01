import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "contador";
export const tokenFor = (password: string) => createHmac("sha256", password).update("contador-calorias-v1").digest("hex");

export function same(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
