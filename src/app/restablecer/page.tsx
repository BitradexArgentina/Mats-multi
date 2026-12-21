import Link from "@/components/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PasswordForm } from "@/app/[slug]/admin/cuenta/password-form";
import { MatsBrand } from "@/components/mats-brand";
import { createClient } from "@/lib/supabase/server";
import { LinkForm } from "./link-form";

export const metadata = { title: "Nueva contraseña" };

type SP = Promise<{ th?: string; a?: string; c?: string }>;

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <MatsBrand link className="mx-auto w-44" />
      <h1 className="title-grad text-4xl">Nueva contraseña</h1>
      <Suspense fallback={<p className="muted text-sm">Cargando…</p>}>
        <Reset searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Reset({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const slug = /^[a-z0-9-]{1,60}$/.test(sp.a ?? "") ? sp.a! : "";
  if (sp.th && /^[A-Za-z0-9_-]{10,200}$/.test(sp.th)) {
    const back = slug ? (sp.c ? `/${slug}/academia#/ingresar` : `/login?next=/${slug}/admin`) : "/login";
    return (
      <>
        <p className="text-sm text-[var(--soft)]">Elegí tu clave nueva. La vas a usar para entrar desde ahora.</p>
        <LinkForm th={sp.th} back={back} backLabel={sp.c ? "Entrar al campus" : "Ingresar"} aca={Boolean(sp.c && slug)} />
      </>
    );
  }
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
