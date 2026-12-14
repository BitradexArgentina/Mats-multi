import { oops } from "@/lib/oops";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember, txt } from "@/lib/admin";
import { refreshStore } from "@/lib/business";
import { cfg } from "@/lib/slots";
import type { Business, DaySchedule, Staff, StaffHours } from "@/types/db";

const DAYS = [
  ["1", "Lun"],
  ["2", "Mar"],
  ["3", "Mié"],
  ["4", "Jue"],
  ["5", "Vie"],
  ["6", "Sáb"],
  ["0", "Dom"],
] as const;
const time = (v: string, d: string) => (/^\d{2}:\d{2}$/.test(v) ? v : d);

async function saveHours(slug: string, id: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) await oops("NO_AUTORIZADO");
  const off = [...new Set(txt(form, "off", 2000).split(/[\s,]+/).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  let hours: StaffHours | null = null;
  if (form.get("mode") === "own") {
    const days: Record<string, DaySchedule> = {};
    for (const [k] of DAYS) {
      const from = time(txt(form, `from${k}`, 5), "09:00");
      const to = time(txt(form, `to${k}`, 5), "18:00");
      days[k] = { on: form.get(`on${k}`) === "on" && to > from, from, to };
    }
    hours = { days, off };
  } else if (off.length) {
    hours = { off };
  }
  const { error } = await supabase.from("staff").update({ hours }).eq("id", id).eq("business_id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
  redirect(`/${slug}/admin/agenda?s=config&ok=${id}#pro-${id}`);
}

/** Horario propio de cada profesional: días, horas y francos/vacaciones. Sin horario propio usa el de la tienda. */
export function StaffHoursEditor({ slug, biz, staff, saved }: { slug: string; biz: Business; staff: Staff[]; saved?: string }) {
  const list = staff.filter((x) => x.active);
  if (!list.length) return null;
  const store = cfg(biz.booking).days;
  const input = "rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2 text-[var(--ink)]";
  return (
    <div className="max-w-xl space-y-3 pt-4">
      <h2 className="title-grad text-3xl">Horario de cada profesional</h2>
      <p className="muted text-sm">
        Si alguien trabaja otros días u horarios, o se toma vacaciones, cargalo acá. El turnero solo ofrece los horarios en que esa persona está.
      </p>
      {list.map((x) => {
        const own = x.hours?.days ? x.hours.days : null;
        const days = own ?? store;
        return (
          <details key={x.id} id={`pro-${x.id}`} open={saved === x.id} className="card scroll-mt-4 !rounded-xl p-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
              <b className="text-[15px]">{x.name}</b>
              <span className="text-[12.5px] text-[var(--soft)]">
                {saved === x.id ? "✓ Guardado" : own ? "Horario propio" : "Igual que la tienda"}
                {x.hours?.off?.length ? ` · ${x.hours.off.length} franco${x.hours.off.length > 1 ? "s" : ""}` : ""} ▾
              </span>
            </summary>
            <form action={saveHours.bind(null, slug, x.id)} className="mt-3 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 rounded-xl border border-[var(--hair)] p-2.5">
                  <input type="radio" name="mode" value="store" defaultChecked={!own} className="accent-[var(--pk)]" /> Igual que la tienda
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-[var(--hair)] p-2.5">
                  <input type="radio" name="mode" value="own" defaultChecked={!!own} className="accent-[var(--pk)]" /> Horario propio
                </label>
              </div>
              <div className="space-y-2">
                {DAYS.map(([k, label]) => {
                  const d = days[k] ?? { on: false, from: "09:00", to: "18:00" };
                  return (
                    <div key={k} className="grid grid-cols-[4.5rem_1fr_1fr] items-center gap-2">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" name={`on${k}`} defaultChecked={d.on} className="h-4 w-4 accent-[var(--pk)]" />
                        {label}
                      </label>
                      <input type="time" name={`from${k}`} defaultValue={d.from} className={input} />
                      <input type="time" name={`to${k}`} defaultValue={d.to} className={input} />
                    </div>
                  );
                })}
                <p className="muted text-xs">Los días y horas solo se usan si elegís «Horario propio».</p>
              </div>
              <label className="block space-y-1">
                <span className="muted">Francos y vacaciones (no toma turnos esos días)</span>
                <input name="off" defaultValue={(x.hours?.off ?? []).join(", ")} placeholder="2026-12-24, 2027-01-10" className={`w-full ${input}`} />
                <span className="muted block text-xs">Fechas AAAA-MM-DD separadas por coma.</span>
              </label>
              <button className="btn btn-primary !min-h-11">Guardar horario de {x.name}</button>
            </form>
          </details>
        );
      })}
    </div>
  );
}
