import { NextResponse } from "next/server";
import { COOKIE, same, tokenFor } from "@/lib/auth";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { senha?: unknown } | null;
  const password = process.env.APP_PASSWORD;
  const given = typeof body?.senha === "string" ? body.senha : "";
  if (!password || !same(tokenFor(given), tokenFor(password))) {
    await new Promise((r) => setTimeout(r, 1000));
    return NextResponse.json({ error: "Senha incorreta." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, tokenFor(password), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
