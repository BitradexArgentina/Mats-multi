import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Field, NoAccess, Save } from "@/components/form";
import { num, requireMember, txt } from "@/lib/admin";
import { cfg } from "@/lib/slots";
import type { BookingConfig, DaySchedule } from "@/types/db";

export const metadata = { title: "Agenda" };

const DAYS = [
  ["1", "Lunes"],
  ["2", "Martes"],
  ["3", "Miércoles"],
  ["4", "Jueves"],
  ["5", "Viernes"],
  ["6", "Sábado"],
  ["0", "Domingo"],
] as const;

const time = (v: string, d: string) => (/^\d{2}:\d{2}$/.test(v) ? v : d);

export default function Page({ params }: PageProps<"/[slug]/admin/agenda">) {
  return (
    <Suspense>
      <Agenda params={params} />
    </Suspense>
  );
}

async function save(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) throw new Error("NO_AUTORIZADO");
  const days: Record<string, DaySchedule> = {};
  for (const [k] of DAYS) {
    const from = time(txt(form, `from${k}`, 5), "09:00");
    const to = time(txt(form, `to${k}`, 5), "18:00");
    days[k] = { on: form.get(`on${k}`) === "on" && to > from, from, to };
  }
  const off = txt(form, "off", 2000)
    .split(/[\s,]+/)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const booking: BookingConfig = {
    step: num(form, "step", 5, 240, 30),
    dep: num(form, "dep", 0, 100, 30),
    hold: num(form, "hold", 0, 168, 24),
    lead: num(form, "lead", 0, 720, 2),
    ahead: num(form, "ahead", 1, 120, 30),
    days,
    off: [...new Set(off)].sort(),
    policy: txt(form, "policy", 1000),
  };
  const { error } = await supabase
    .from("businesses")
    .update({ booking })
    .eq("id", biz.id);
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}`, "layout");
}

async function Agenda({
  params,
}: Pick<PageProps<"/[slug]/admin/agenda">, "params">) {
  const { slug } = await params;
  const { biz, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  const c = cfg(biz.booking);

  return (
    <form action={save.bind(null, slug)} className="max-w-xl space-y-4">
      <h1 className="title-grad text-3xl">Agenda</h1>
      <div className="space-y-2">
        {DAYS.map(([k, label]) => {
          const d = c.days[k] ?? { on: false, from: "09:00", to: "18:00" };
          return (
            <div
              key={k}
              className="grid grid-cols-[7rem_1fr_1fr] items-center gap-3 text-sm"
            >
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name={`on${k}`}
                  defaultChecked={d.on}
                  className="h-4 w-4"
                />
                {label}
              </label>
              <input
                type="time"
                name={`from${k}`}
                defaultValue={d.from}
                className="rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2"
              />
              <input
                type="time"
                name={`to${k}`}
                defaultValue={d.to}
                className="rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2"
              />
            </div>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Minutos entre turnos"
          name="step"
          type="number"
          defaultValue={c.step}
          min={5}
          max={240}
        />
        <Field
          label="Seña (%)"
          name="dep"
          type="number"
          defaultValue={c.dep}
          min={0}
          max={100}
          hint="0 = sin seña, se paga el total."
        />
        <Field
          label="Horas para pagar antes de liberar el turno"
          name="hold"
          type="number"
          defaultValue={c.hold}
          min={0}
          max={168}
        />
        <Field
          label="Anticipación mínima (horas)"
          name="lead"
          type="number"
          defaultValue={c.lead}
          min={0}
          max={720}
        />
        <Field
          label="Días visibles hacia adelante"
          name="ahead"
          type="number"
          defaultValue={c.ahead}
          min={1}
          max={120}
        />
      </div>
      <Field
        label="Días cerrados (feriados, vacaciones)"
        name="off"
        defaultValue={c.off.join(", ")}
        placeholder="2026-12-25, 2027-01-01"
        hint="Fechas AAAA-MM-DD separadas por coma."
      />
      <label className="block space-y-1 text-sm">
        <span className="muted">Política de turnos (una regla por línea)</span>
        <textarea
          name="policy"
          rows={4}
          defaultValue={biz.booking.policy ?? ""}
          className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2.5"
        />
      </label>
      <Save />
    </form>
  );
}
