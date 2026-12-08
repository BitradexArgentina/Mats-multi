import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Field, Save } from "@/components/form";
import { MatsBrand } from "@/components/mats-brand";
import { txt } from "@/lib/admin";
import { FEATURES, PLANS, hasFeature } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";
import type { Business } from "@/types/db";

export const metadata = { title: "Panel maestro" };

const ERR: Record<string, string> = {
  NO_AUTORIZADO: "Tu cuenta no es administradora de Mats.",
  EMAIL_INVALIDO: "El email del dueño no es válido.",
  CLAVE_CORTA: "La contraseña inicial tiene que tener al menos 8 caracteres.",
  SLUG: "El identificador ya existe o no es válido. Usá minúsculas, números y guiones (ej: estetica-sofia).",
};

async function requirePlatform() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect("/login?next=/plataforma");
  const { data: ok } = await supabase.rpc("is_platform_admin");
  return { supabase, ok: Boolean(ok) };
}

async function create(form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const slug = txt(form, "slug", 40)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const { error } = await supabase.rpc("platform_create_business", {
    p_slug: slug,
    p_name: txt(form, "name", 80),
    p_email: txt(form, "email", 200),
    p_password: String(form.get("password") ?? ""),
    p_plan: form.get("plan") === "pro" ? "pro" : "free",
  });
  if (error) {
    const code =
      Object.keys(ERR).find((k) => error.message.includes(k)) ??
      (/slug|duplicate|check/i.test(error.message) ? "SLUG" : "");
    redirect(
      `/plataforma?error=${code || encodeURIComponent(error.message.slice(0, 120))}`,
    );
  }
  revalidatePath("/plataforma");
  redirect(`/plataforma?ok=${slug}`);
}

async function update(id: string, form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const features = Object.fromEntries(
    FEATURES.map((f) => [f.key, form.get(`f_${f.key}`) === "on"]),
  );
  const { error } = await supabase
    .from("businesses")
    .update({
      plan: form.get("plan") === "pro" ? "pro" : "free",
      status: form.get("status") === "suspended" ? "suspended" : "active",
      features,
    })
    .eq("id", id);
  if (error)
    redirect(
      `/plataforma?error=${encodeURIComponent(error.message.slice(0, 120))}`,
    );
  revalidatePath("/plataforma");
  revalidatePath("/", "layout");
}

async function setPassword(id: string, form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const { error } = await supabase.rpc("platform_set_owner_password", {
    p_business: id,
    p_password: String(form.get("password") ?? ""),
  });
  if (error)
    redirect(
      `/plataforma?error=${error.message.includes("CLAVE_CORTA") ? "CLAVE_CORTA" : encodeURIComponent(error.message.slice(0, 120))}`,
    );
  redirect("/plataforma?pw=1");
}

export default function Page({ searchParams }: PageProps<"/plataforma">) {
  return (
    <main className="store mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 pb-16 pt-6">
      <div className="flex items-center justify-between">
        <MatsBrand link className="w-28" />
        <span className="eyebrow">Panel maestro</span>
      </div>
      <Suspense fallback={<p className="muted text-sm">Cargando…</p>}>
        <Master searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Master({
  searchParams,
}: Pick<PageProps<"/plataforma">, "searchParams">) {
  const sp = await searchParams;
  const { supabase, ok } = await requirePlatform();
  if (!ok) return <p className="muted text-sm">{ERR.NO_AUTORIZADO}</p>;
  const { data } = await supabase
    .from("businesses")
    .select("*")
    .order("created_at", { ascending: false });
  const list = (data ?? []) as Business[];
  const { data: owners } = await supabase.rpc("platform_owners");
  const ownerOf = (id: string) =>
    (owners ?? [])
      .filter((o) => o.business_id === id)
      .map((o) => o.email)
      .join(", ");
  const error = typeof sp.error === "string" ? (ERR[sp.error] ?? sp.error) : "";
  const created = typeof sp.ok === "string" ? sp.ok : "";
  const pwChanged = sp.pw === "1";
  const field =
    "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

  return (
    <>
      {error && (
        <p className="card border-red-400/40 p-3 text-sm text-red-300">
          {error}
        </p>
      )}
      {pwChanged && (
        <p className="card p-3 text-sm">
          Listo, la contraseña del dueño quedó cambiada.
        </p>
      )}
      {created && (
        <p className="card p-3 text-sm">
          Tienda creada:{" "}
          <Link className="brand underline" href={`/${created}`}>
            /{created}
          </Link>
          . El dueño entra en{" "}
          <Link
            className="brand underline"
            href={`/login?next=/${created}/admin`}
          >
            /login
          </Link>{" "}
          con el email y la contraseña que cargaste.
        </p>
      )}

      <section className="card space-y-4 p-4">
        <h1 className="title-grad text-3xl">Nueva tienda</h1>
        <form action={create} className="space-y-3">
          <Field
            label="Nombre del negocio"
            name="name"
            required
            placeholder="Estética Sofía"
          />
          <Field
            label="Identificador (va en el link)"
            name="slug"
            required
            placeholder="estetica-sofia"
            hint="Queda como mats-multi.onrender.com/estetica-sofia"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Email del dueño" name="email" type="email" required />
            <Field
              label="Contraseña inicial del dueño"
              name="password"
              type="text"
              minLength={8}
              hint="Si el email ya tiene cuenta, se usa la suya."
            />
          </div>
          <label className="block space-y-1 text-sm">
            <span className="muted">Plan</span>
            <select name="plan" className={field} defaultValue="free">
              {PLANS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <Save>Crear tienda</Save>
        </form>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="title-grad text-3xl">Tiendas</h2>
          <span className="muted text-sm">{list.length} en total</span>
        </div>
        {list.map((b) => (
          <div key={b.id} className="card space-y-3 p-4">
            <form action={update.bind(null, b.id)} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <b className="font-head block truncate text-[16px]">
                    {b.name}
                  </b>
                  <span className="muted text-xs">/{b.slug}</span>
                  <span className="block text-[13px]">
                    Dueño:{" "}
                    <b className="brand">{ownerOf(b.id) || "sin dueño"}</b>
                  </span>
                </div>
                <span
                  className={`badge ${b.status === "active" ? "badge-gold" : "badge-new"}`}
                >
                  {b.status === "active" ? "ACTIVA" : "PAUSADA"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 text-sm">
                <Link href={`/${b.slug}`} className="chip !h-9">
                  Ver tienda
                </Link>
                <Link href={`/${b.slug}/admin`} className="chip !h-9">
                  Entrar a su panel
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-sm">
                  <span className="muted">Plan</span>
                  <select name="plan" defaultValue={b.plan} className={field}>
                    {PLANS.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="muted">Estado</span>
                  <select
                    name="status"
                    defaultValue={b.status}
                    className={field}
                  >
                    <option value="active">Activa</option>
                    <option value="suspended">Pausada (no se ve)</option>
                  </select>
                </label>
              </div>
              <fieldset className="grid gap-2 sm:grid-cols-2">
                <legend className="eyebrow mb-2">Servicios</legend>
                {FEATURES.map((f) => (
                  <label
                    key={f.key}
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-sm"
                  >
                    <input
                      type="checkbox"
                      name={`f_${f.key}`}
                      defaultChecked={hasFeature(b, f.key)}
                      className="mt-0.5 h-4 w-4 accent-[var(--pk)]"
                    />
                    <span>
                      <b className="block font-semibold">{f.label}</b>
                      <small className="muted">{f.hint}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <Save>Guardar</Save>
            </form>
            <form
              action={setPassword.bind(null, b.id)}
              className="flex flex-wrap items-end gap-2 border-t border-[var(--hair)] pt-3"
            >
              <label className="min-w-0 flex-1 space-y-1 text-sm">
                <span className="muted">Nueva contraseña del dueño</span>
                <input
                  name="password"
                  type="text"
                  minLength={8}
                  required
                  placeholder="mínimo 8 caracteres"
                  className={field}
                />
              </label>
              <button className="btn btn-outline !min-h-11 !w-auto !px-4 !text-[13px]">
                Cambiar contraseña
              </button>
            </form>
          </div>
        ))}
      </section>
    </>
  );
}
