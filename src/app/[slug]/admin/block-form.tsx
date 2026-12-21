"use client";

import { useActionState } from "react";
import { blockSlot } from "./actions";

/** Bloquear un horario a elegir: ese rato nadie puede reservar (con un profesional o toda la agenda). */
export function BlockForm({ slug, staff, today }: { slug: string; staff: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState(blockSlot.bind(null, slug), null);
  const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  return (
    <form action={action} className="card space-y-3 p-4">
      <h3 className="font-semibold">🚫 Bloquear horario a elegir</h3>
      <div className="grid grid-cols-3 gap-2 text-sm">
        <label className="col-span-3 space-y-1 sm:col-span-1">
          <span className="muted">Día</span>
          <input type="date" name="day" required min={today} defaultValue={today} className={f} />
        </label>
        <label className="space-y-1">
          <span className="muted">Desde</span>
          <input type="time" name="from" required defaultValue="13:00" className={f} />
        </label>
        <label className="space-y-1">
          <span className="muted">Hasta</span>
          <input type="time" name="to" required defaultValue="14:00" className={f} />
        </label>
      </div>
      {staff.length > 0 && (
        <label className="block space-y-1 text-sm">
          <span className="muted">¿De quién?</span>
          <select name="staff" className={f} defaultValue="">
            <option value="">Toda la agenda</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <input name="note" maxLength={60} placeholder="Motivo (opcional): almuerzo, trámite…" className={`${f} text-sm`} />
      <button disabled={pending} className="btn btn-primary">
        {pending ? "Bloqueando…" : "Bloquear"}
      </button>
      {state?.ok && <p className="text-sm text-emerald-300">Listo, ese horario quedó bloqueado.</p>}
      {state?.error && <p className="text-sm text-red-300">{state.error}</p>}
    </form>
  );
}
