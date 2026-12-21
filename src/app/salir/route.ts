import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Cerrar sesión (paneles y campus) y volver al ingreso con usuario y contraseña. */
async function out(req: Request) {
  const url = new URL(req.url);
  const next = url.searchParams.get("next") ?? "/";
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(safe)}`, url), 303);
}

export const POST = out;
export const GET = out;
