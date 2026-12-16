import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MatsBrand } from "@/components/mats-brand";
import { createClient } from "@/lib/supabase/server";
import { REQ_STATUS, SETUP_EXTRAS, type SetupRequest } from "@/lib/setup";
import { formatPrice } from "@/lib/format";
import { nowMs } from "@/lib/slots";

export const metadata = { title: "Armados · Panel maestro" };

async function platform() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect("/login?next=/plataforma/armados");
  const { data: ok } = await supabase.rpc("is_platform_admin");
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  return supabase;
}

/** Cambia el estado de un pedido de armado. */
async function setStatus(id: string, status: SetupRequest["status"], back: string) {
  "use server";
  const supabase = await platform();
  if (!(status in REQ_STATUS)) redirect(back);
  await supabase.from("setup_requests").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/plataforma/armados");
  redirect(back);
}

export default function Page({ searchParams }: PageProps<"/plataforma/armados">) {
  return (
    <main className="store mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-28 pt-6 lg:max-w-4xl">
      <div className="flex items-center justify-between">
        <MatsBrand link className="w-28" />
        <Link href="/plataforma" className="chip !h-9 !px-3 text-sm">
          ← Panel maestro
        </Link>
      </div>
      <Suspense fallback={<p className="muted text-sm">Cargando…</p>}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Inbox({ searchParams }: Pick<PageProps<"/plataforma/armados">, "searchParams">) {
  const sp = await searchParams;
  const all = sp.ver === "todos";
  const supabase = await platform();
  let q = supabase.from("setup_requests").select("*").order("created_at", { ascending: true }).limit(200);
  if (!all) q = q.neq("status", "entregado");
  const [{ data: rows }, { data: bizRows }] = await Promise.all([q, supabase.from("businesses").select("id,name,slug,tier")]);
  const reqs = (rows ?? []) as SetupRequest[];
  const biz = new Map((bizRows ?? []).map((b) => [b.id, b]));
  const now = nowMs();
  const days = (iso: string) => Math.floor((now - Date.parse(iso)) / 864e5);
  const order: SetupRequest["status"][] = ["pedido", "armado", "revisar", "entregado"];

  return (
    <>
      <div className="space-y-1">
        <p className="eyebrow">Configuración incluida</p>
        <h1 className="title-grad text-3xl">Armados</h1>
        <p className="muted text-sm">Pedidos de armado que mandan los dueños desde su panel. Abrí cada uno con «Armar»: ahí tenés su lista, sus fotos y su logo listos para cargar.</p>
      </div>
      <div className="flex gap-2 text-sm">
        <Link href="/plataforma/armados" className={`chip !h-9 ${!all ? "border-[var(--pk)] text-[var(--pk)]" : ""}`}>
          Sin entregar
        </Link>
        <Link href="/plataforma/armados?ver=todos" className={`chip !h-9 ${all ? "border-[var(--pk)] text-[var(--pk)]" : ""}`}>
          Todos
        </Link>
      </div>
      {reqs.length === 0 ? (
        <p className="card p-4 text-sm">No hay pedidos {all ? "" : "sin entregar"}. Cuando un dueño mande su pedido de armado, aparece acá.</p>
      ) : (
        <ul className="space-y-3">
          {reqs.map((r) => {
            const b = biz.get(r.business_id);
            const st = REQ_STATUS[r.status];
            const n = days(r.created_at);
            const lines = (r.data.list ?? "").split("\n").filter((l) => l.trim()).length;
            return (
              <li key={r.id} className="card space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <b className="block truncate text-[16px]">{b?.name ?? "Tienda"}</b>
                    <span className="muted text-[12.5px]">
                      /{b?.slug} · hace {n === 0 ? "menos de 1 día" : `${n} ${n === 1 ? "día" : "días"}`}
                    </span>
                  </div>
                  <b className={`shrink-0 text-[13px] ${st.tone}`}>{st.label}</b>
                </div>
                <p className="text-[13px] text-[var(--soft)]">
                  {lines} renglones de lista · {r.data.photos?.length ?? 0} fotos · {r.data.logo ? "con logo" : "sin logo"}
                  {r.data.instagram ? ` · ${r.data.instagram}` : ""}
                </p>
                {(r.data.extras?.length || r.data.inc === false || r.data.total) ? (
                  <p className="text-[13px]">
                    {r.data.inc === false ? "Armado aparte" : "Armado incluido en el plan"}
                    {r.data.extras?.length ? ` · extras: ${r.data.extras.map((x) => SETUP_EXTRAS.find((e) => e.key === x)?.label ?? x).join(", ")}` : ""}
                    {r.data.total ? <b className="brand"> · a cobrar {formatPrice(r.data.total, "ARS")}</b> : null}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link href={`/plataforma/armar/${r.business_id}`} className="chip !h-9 border-[var(--pk)] text-[var(--pk)]">
                    🛠️ Armar
                  </Link>
                  {order
                    .filter((s) => s !== r.status)
                    .map((s) => (
                      <form key={s} action={setStatus.bind(null, r.id, s, `/plataforma/armados${all ? "?ver=todos" : ""}`)}>
                        <button className="chip !h-9">→ {REQ_STATUS[s].label}</button>
                      </form>
                    ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
