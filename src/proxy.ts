import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // Links viejos de "olvidé mi contraseña" que Supabase manda a la página principal con ?code=:
  // los llevamos a crear la clave nueva en vez de dejarlos en la página de ventas.
  const u = request.nextUrl;
  if (u.pathname === "/" && u.searchParams.get("code")) {
    const to = new URL("/auth/confirm", u.origin);
    to.searchParams.set("code", u.searchParams.get("code")!);
    to.searchParams.set("next", "/restablecer");
    return NextResponse.redirect(to);
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
