import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PasswordForm } from "@/app/[slug]/admin/cuenta/password-form";
import { MatsBrand } from "@/components/mats-brand";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Nueva contraseña" };

export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <MatsBrand link className="mx-auto w-44" />
      <h1 className="title-grad text-4xl">Nueva contraseña</h1>
      <Suspense fallback={<p className="muted text-sm">Cargando…</p>}>
        <Reset />
      </Suspense>
    </main>
  );
}

async function Reset() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect("/login?error=1");
  const uid = claims.claims.sub;
  const { data: rows } = await supabase
    .from("business_members")
    .select("business_id")
    .eq("user_id", uid);
  const ids = (rows ?? []).map((r) => r.business_id);
  const { data: stores } = ids.length
    ? await supabase.from("businesses").select("slug, name").in("id", ids)
    : { data: [] as { slug: string; name: string }[] };
  return (
    <>
      <p className="text-sm text-[var(--soft)]">
        Ingresaste con el link del mail
        {claims.claims.email ? ` (${claims.claims.email})` : ""}. Elegí tu
        contraseña nueva.
      </p>
      <PasswordForm />
      {(stores ?? []).map((s) => (
        <Link
          key={s.slug}
          href={`/${s.slug}/admin`}
          className="btn btn-outline"
        >
          Ir al panel de {s.name}
        </Link>
      ))}
    </>
  );
}
