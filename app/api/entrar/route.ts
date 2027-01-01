import { NextResponse } from "next/server";
import { createAttempts } from "@/lib/attempts";
import { COOKIE, same, tokenFor } from "@/lib/auth";

const attempts = createAttempts();

export async function POST(req: Request) {
  // Na Vercel, este cabeçalho é definido pela plataforma e não pelo visitante.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const body = (await req.json().catch(() => null)) as { senha?: unknown } | null;
  const password = process.env.APP_PASSWORD;
  if (attempts.blocked(ip)) return NextResponse.json({ error: "Muitas tentativas. Espere 10 minutos." }, { status: 429 });
  const given = typeof body?.senha === "string" ? body.senha : "";
  if (!password || !same(tokenFor(given), tokenFor(password))) {
    attempts.fail(ip);
    await new Promise((r) => setTimeout(r, 1000));
    return NextResponse.json({ error: "Senha incorreta." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, tokenFor(password), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
