import { oops } from "@/lib/oops";
import { refreshStore } from "@/lib/business";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hasFeature } from "@/lib/features";
import { Suspense } from "react";
import { Check, Field, NoAccess, Save } from "@/components/form";
import { requireMember, txt, url } from "@/lib/admin";
import type { Business } from "@/types/db";

export const metadata = { title: "Cómo te pagan" };

export default function Page({ params, searchParams }: PageProps<"/[slug]/admin/cobros">) {
  return (
    <Suspense>
      <Cobros params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function save(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, payOwner } = await requireMember(slug);
  // Solo el dueño de la tienda (Mats tampoco) cambia sus datos de cobro.
  if (!payOwner) await oops("SOLO_DUENO_COBROS");
  const mplink = url(form, "mplink");
  const { error } = await supabase
    .from("businesses")
    .update({
      payments: {
        mpauto: biz.payments?.mpauto,
        transfer: form.get("transfer") === "on",
        mp: form.get("mp") === "on" && (Boolean(mplink) || Boolean(biz.payments?.mpauto)),
        titular: txt(form, "titular", 80),
        banco: txt(form, "banco", 80),
        alias: txt(form, "alias", 40),
        cbu: txt(form, "cbu", 22).replace(/\D/g, ""),
        cvu: txt(form, "cvu", 22).replace(/\D/g, ""),
        instrucciones: txt(form, "instrucciones", 300),
        mplink,
      },
    })
    .eq("id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
}

async function saveMp(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, payOwner } = await requireMember(slug);
  if (!payOwner) await oops("SOLO_DUENO_COBROS");
  const token = form.get("off") === "1" ? "" : String(form.get("token") ?? "").trim();
  const { error } = await supabase.rpc("mp_set_token", { p_business: biz.id, p_token: token });
  if (error) redirect(`/${slug}/admin/cobros?mp=${error.message.includes("CLAVE_MP_INVALIDA") ? "mala" : "error"}`);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
  redirect(`/${slug}/admin/cobros?mp=${token ? "ok" : "off"}`);
}

async function Cobros({
  params,
  searchParams,
}: Pick<PageProps<"/[slug]/admin/cobros">, "params" | "searchParams">) {
  const { slug } = await params;
  const { biz, owner, payOwner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  const p = biz.payments;
  // Mats entra con todos los permisos, pero los medios de pago son privados del dueño: solo ve si están listos.
  if (!payOwner) return <PayStatus p={p} />;
  const mpMsg = { ok: "✅ Listo: Mercado Pago automático conectado.", off: "Mercado Pago automático desconectado.", mala: "Esa clave no es válida. Tiene que empezar con APP_USR-", error: "No se pudo guardar. Probá de nuevo." }[String((await searchParams).mp ?? "")];

  return (
    <div className="max-w-xl space-y-4">
    {hasFeature(biz, "mp_auto") && (
      <section className="card space-y-3 p-4">
        <h2 className="font-head text-[18px] font-bold">⚡ Mercado Pago automático</h2>
        <p className="text-[13.5px] text-[var(--soft)]">
          El cliente paga con Mercado Pago y el turno se confirma solo, sin que revises nada. La plata entra directo a tu cuenta.
        </p>
        {mpMsg && <p className="rounded-xl border border-[var(--hair2)] p-2.5 text-sm">{mpMsg}</p>}
        {p.mpauto ? (
          <form action={saveMp.bind(null, slug)} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-emerald-300">● Conectado</span>
            <input type="hidden" name="off" value="1" />
            <button className="btn btn-outline !min-h-10 !w-auto !px-4 !text-[13px]">Desconectar</button>
          </form>
        ) : (
          <form action={saveMp.bind(null, slug)} className="space-y-3">
            <ol className="list-decimal space-y-1 pl-5 text-[13px] text-[var(--soft)]">
              <li>
                Entrá a{" "}
                <a className="brand underline" href="https://www.mercadopago.com.ar/developers/panel/app" target="_blank" rel="noreferrer">
                  Mercado Pago Developers
                </a>{" "}
                con tu cuenta de Mercado Pago.
              </li>
              <li>Tocá «Crear aplicación», ponele el nombre de tu negocio y elegí «Pagos online» → «Checkout Pro».</li>
              <li>Entrá a «Credenciales de producción» y copiá el «Access Token» (empieza con APP_USR-).</li>
              <li>Pegalo acá abajo y tocá Conectar.</li>
            </ol>
            <input name="token" required placeholder="APP_USR-…" autoComplete="off" className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]" />
            <button className="btn btn-primary">Conectar Mercado Pago</button>
            <p className="muted text-[12px]">Tu clave queda guardada en secreto: nadie la puede ver, ni siquiera desde el panel.</p>
          </form>
        )}
      </section>
    )}
    <form action={save.bind(null, slug)} className="space-y-4">
      <h1 className="title-grad text-3xl">Cómo te pagan</h1>
      <h2 className="eyebrow">Transferencia</h2>
      <Check
        label="Aceptar transferencias"
        name="transfer"
        defaultChecked={p.transfer !== false}
      />
      <Field label="Titular" name="titular" defaultValue={p.titular} />
      <Field label="Banco" name="banco" defaultValue={p.banco} />
      <Field label="Alias" name="alias" defaultValue={p.alias} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="CBU"
          name="cbu"
          defaultValue={p.cbu}
          inputMode="numeric"
        />
        <Field
          label="CVU"
          name="cvu"
          defaultValue={p.cvu}
          inputMode="numeric"
        />
      </div>
      <Field
        label="Instrucciones (opcional)"
        name="instrucciones"
        defaultValue={p.instrucciones}
      />
      <h2 className="pt-2 font-semibold">Mercado Pago</h2>
      <Check label="Aceptar Mercado Pago" name="mp" defaultChecked={p.mp} />
      <Field
        label="Link de pago de Mercado Pago"
        name="mplink"
        defaultValue={p.mplink}
        placeholder="https://mpago.la/..."
        hint={p.mpauto ? "Opcional: con Mercado Pago automático conectado no hace falta." : "Creá un link de pago en tu cuenta de Mercado Pago y pegalo acá (o conectá Mercado Pago automático arriba)."}
      />
      <Save />
    </form>
    </div>
  );
}

/** Lo único que ve Mats de los cobros de una tienda: si cada medio está configurado. Nunca los datos. */
function PayStatus({ p }: { p: Business["payments"] }) {
  const rows: [string, boolean][] = [
    ["Transferencia (alias o CBU cargado)", p.transfer !== false && Boolean(p.alias || p.cbu || p.cvu)],
    ["Mercado Pago automático", Boolean(p.mpauto)],
    ["Link de pago de Mercado Pago", Boolean(p.mplink)],
  ];
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="title-grad text-3xl">Cómo te pagan</h1>
      <p className="card p-4 text-sm">🔒 Solo el dueño de la tienda puede ver y cambiar sus medios de pago. Desde Mats ves si están configurados.</p>
      <ul className="card divide-y divide-[var(--hair)] p-0">
        {rows.map(([t, on]) => (
          <li key={t} className="flex items-center justify-between gap-3 p-3.5 text-sm">
            <span>{t}</span>
            <b className={on ? "text-emerald-300" : "text-red-300"}>{on ? "● Listo" : "● Falta"}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
