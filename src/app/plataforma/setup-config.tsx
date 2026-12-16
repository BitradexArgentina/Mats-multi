// Panel maestro → Configuración: precio del armado, extras (logo, banner, diseño) y sus condiciones.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { SETUP_EXTRAS, type SetupCfg } from "@/lib/setup";

type Sb = Awaited<ReturnType<typeof createClient>>;
const money = (form: FormData, k: string) => Math.max(0, Math.min(10_000_000, Math.round(Number(String(form.get(k) ?? "").replace(/\D/g, "")) || 0)));
const text = (form: FormData, k: string, n: number) => String(form.get(k) ?? "").trim().slice(0, n);

async function saveSetupCfg(form: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_platform_admin");
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const p: SetupCfg = {
    price: money(form, "price"),
    logo: money(form, "logo"),
    banner: money(form, "banner"),
    design: money(form, "design"),
    inc: text(form, "inc", 1500),
    client: text(form, "client", 1500),
    terms: text(form, "terms", 3000),
  };
  const { error } = await supabase.rpc("platform_set_setup_cfg", { p });
  revalidatePath("/plataforma");
  redirect(`/plataforma?s=config${error ? `&error=${encodeURIComponent(error.message.slice(0, 120))}` : "&ok_setup=1"}#armado`);
}

export async function SetupConfig({ supabase, saved }: { supabase: Sb; saved: boolean }) {
  const { data } = await supabase.rpc("setup_info");
  const c = (data ?? {}) as SetupCfg;
  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  return (
    <form id="armado" action={saveSetupCfg} className="card scroll-mt-4 space-y-3 p-4">
      <span>
        <b className="block">🛠️ Armado de tiendas: precio y condiciones</b>
        <small className="muted">
          Lo ve el dueño en su panel, en «Que te armen la tienda». En los planes con «Configuración incluida» el armado sale $0 y solo paga los extras que elija. Dejá un precio en 0 para no ofrecerlo.
        </small>
      </span>
      {saved && <p className="text-sm text-emerald-300">Guardado. Los dueños ya ven los precios nuevos.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1 text-sm sm:col-span-2">
          <span className="muted">Armado completo, pago único ($). Para planes sin configuración incluida.</span>
          <input name="price" inputMode="numeric" defaultValue={c.price || ""} placeholder="0 = solo consulta por WhatsApp" className={field} />
        </label>
        {SETUP_EXTRAS.map((e) => (
          <label key={e.key} className="block space-y-1 text-sm">
            <span className="muted">{e.label} ($)</span>
            <input name={e.key} inputMode="numeric" defaultValue={c[e.key] || ""} placeholder="0 = no se ofrece" className={field} />
          </label>
        ))}
      </div>
      <label className="block space-y-1 text-sm">
        <span className="muted">Qué incluye el armado (un punto por renglón)</span>
        <textarea name="inc" rows={4} maxLength={1500} defaultValue={c.inc ?? ""} placeholder={"Carga de hasta 30 servicios con precios\nLogo y banner con las fotos que nos mandes\nHorarios y equipo configurados"} className={field} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="muted">Qué tiene que mandar el cliente</span>
        <textarea name="client" rows={3} maxLength={1500} defaultValue={c.client ?? ""} placeholder={"Lista de servicios con precios\nFotos de sus trabajos\nSus datos de cobro los carga el cliente (nosotros no los vemos)"} className={field} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="muted">Condiciones (plazos, cambios incluidos, forma de pago)</span>
        <textarea name="terms" rows={4} maxLength={3000} defaultValue={c.terms ?? ""} placeholder={"Entrega en hasta 5 días hábiles desde que recibimos todo.\nIncluye 1 ronda de cambios."} className={field} />
      </label>
      <button className="btn btn-primary !w-auto px-4">Guardar armado</button>
    </form>
  );
}
