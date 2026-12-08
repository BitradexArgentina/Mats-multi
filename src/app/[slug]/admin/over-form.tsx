"use client";

import { useActionState } from "react";
import { manualBooking } from "./actions";

/** Cargar un turno a mano / sobreturno: fuera de horario, día cerrado o sin respetar el intervalo. Nunca pisa otro turno. */
export function OverForm({
  slug,
  staff,
  items,
  today,
}: {
  slug: string;
  staff: { id: string; name: string }[];
  items: { id: string; name: string; duration: number; price: number }[];
  today: string;
}) {
  const [state, action, pending] = useActionState(manualBooking.bind(null, slug), null);
  const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  return (
    <form action={action} className="card space-y-3 border-violet-400/40 p-4">
      <h3 className="font-semibold">➕ Cargar turno / sobreturno</h3>
      <p className="muted text-[13px]">Para clientas que te escriben por WhatsApp o un turno extra fuera de tu horario. Nunca se superpone con otro turno.</p>
      <label className="block space-y-1 text-sm">
        <span className="muted">Servicio</span>
        <select name="item" className={f} defaultValue={items[0]?.id ?? ""}>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} · {i.duration} min
            </option>
          ))}
          <option value="">Otro (escribir abajo)</option>
        </select>
      </label>
      <input name="service" maxLength={120} placeholder="Nombre del servicio si elegiste «Otro»" className={`${f} text-sm`} />
      <div className="grid grid-cols-3 gap-2 text-sm">
        <label className="col-span-3 space-y-1 sm:col-span-1">
          <span className="muted">Día</span>
          <input type="date" name="day" required defaultValue={today} className={f} />
        </label>
        <label className="space-y-1">
          <span className="muted">Hora</span>
          <input type="time" name="from" required defaultValue="20:00" className={f} />
        </label>
        <label className="space-y-1">
          <span className="muted">Minutos (si es «Otro»)</span>
          <input type="number" name="minutes" min={5} max={720} placeholder="60" className={f} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <input name="name" required maxLength={80} placeholder="Nombre de la clienta" className={f} />
        <input name="phone" maxLength={30} placeholder="WhatsApp" className={f} />
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <input type="number" name="price" min={0} placeholder="Precio (opcional)" className={f} />
        {staff.length > 0 && (
          <select name="staff" className={f} defaultValue="">
            <option value="">Toda la agenda</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <button disabled={pending} className="btn btn-primary">
        {pending ? "Guardando…" : "Cargar turno"}
      </button>
      {state?.ok && <p className="text-sm text-emerald-300">Listo, el turno quedó cargado como reservado.</p>}
      {state?.error && <p className="text-sm text-red-300">{state.error}</p>}
    </form>
  );
}
