import { type NextRequest, NextResponse } from "next/server";
import { COOKIE, same, tokenFor } from "./lib/auth";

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
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Entre de novo." }, { status: 401 });
  const url = new URL("/entrar", req.url);
  if (search === "?falar=1") url.searchParams.set("falar", "1");
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/|manifest.webmanifest|icon-|favicon.ico).*)"] };
