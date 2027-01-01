import { type NextRequest, NextResponse } from "next/server";
import { createAttempts } from "./lib/attempts";
import { COOKIE, same, tokenFor } from "./lib/auth";

const attempts = createAttempts();

export function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    // Sem senha, o app só abre em desenvolvimento.
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse("APP_PASSWORD não configurada", { status: 503 });
  }
  const { pathname, search } = req.nextUrl;
  if (pathname === "/entrar" || pathname === "/api/entrar") return NextResponse.next();
  if (same(req.cookies.get(COOKIE)?.value ?? "", tokenFor(password))) return NextResponse.next();
  const bearer = pathname.startsWith("/api/") && req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (bearer) {
    // Registro feito de fora do navegador, com a mesma senha e o mesmo limite de erros do login.
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    if (attempts.blocked(ip)) return NextResponse.json({ error: "Muitas tentativas. Espere 10 minutos." }, { status: 429 });
    if (same(tokenFor(bearer), tokenFor(password))) return NextResponse.next();
    attempts.fail(ip);
  }
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Entre de novo." }, { status: 401 });
  const url = new URL("/entrar", req.url);
  if (search === "?falar=1") url.searchParams.set("falar", "1");
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/|manifest.webmanifest|icon-|favicon.ico).*)"] };
