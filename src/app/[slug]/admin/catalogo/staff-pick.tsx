"use client";

import { useEffect, useRef, useState } from "react";
import type { DaySchedule } from "@/types/db";

export type PickStaff = { id: string; name: string; active: boolean; days: string };

const DAYS = [
  ["1", "Lun"],
  ["2", "Mar"],
  ["3", "Mié"],
  ["4", "Jue"],
  ["5", "Vie"],
  ["6", "Sáb"],
  ["0", "Dom"],
] as const;

/**
 * ¿Quién da este servicio? (como Luciana: cada servicio tiene su profesional fijo).
 * Obligatorio: elegís una persona del equipo o cargás una nueva con sus días y horario.
 */
export function StaffPick({ staff, current, canAdd, store, configHref }: { staff: PickStaff[]; current?: string | null; canAdd: boolean; store: Record<string, DaySchedule>; configHref: string }) {
  const first = current && staff.some((s) => s.id === current) ? current : staff.length ? "" : "new";
  const [sel, setSel] = useState<string>(first);
  const input = "rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  const cur = staff.find((s) => s.id === sel);
  const d0 = Object.values(store).find((d) => d?.on);
  // Si el dueño cambia el tipo a «Producto», esto no aplica (y no debe bloquear el Guardar).
  const ref = useRef<HTMLDivElement>(null);
  const [isService, setIsService] = useState(true);
  useEffect(() => {
    const k = ref.current?.closest("form")?.querySelector<HTMLSelectElement>('select[name="kind"]');
    if (!k) return;
    const on = () => setIsService(k.value !== "product");
    on();
    k.addEventListener("change", on);
    return () => k.removeEventListener("change", on);
  }, []);
  if (!isService) return <div ref={ref} hidden />;
  return (
    <div ref={ref}>
    <fieldset className="card space-y-3 !rounded-xl border-[var(--gold-line)] p-3.5">
      <legend className="px-1 text-[13px] font-semibold text-[var(--pk)]">¿Quién da este servicio? (obligatorio)</legend>
      {staff.length > 0 && (
        <select name="staff_id" required value={sel} onChange={(e) => setSel(e.target.value)} className={`w-full ${input}`}>
          <option value="" disabled>
            Elegí la persona
          </option>
          {staff.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
              {x.active ? "" : " (inactiva)"}
            </option>
          ))}
          {canAdd && <option value="new">+ Otra persona (nueva)</option>}
        </select>
      )}
      {cur && (
        <p className="text-[12.5px] text-[var(--soft)]">
          Atiende: <b className="text-[var(--ink)]">{cur.days || "con el horario del negocio"}</b>.{" "}
          <a href={configHref} className="brand underline-offset-2 hover:underline">
            Cambiar sus días y horarios
          </a>
        </p>
      )}
      {sel === "new" && (
        <div className="space-y-3">
          {staff.length === 0 && <input type="hidden" name="staff_id" value="new" />}
          <label className="block space-y-1 text-sm">
            <span className="muted">Nombre de la persona</span>
            <input name="new_name" required maxLength={60} placeholder="Ej.: Sofía Pérez" className={`w-full ${input}`} />
          </label>
          <StaffNameTip />
          <div className="space-y-1.5 text-sm">
            <span className="muted">Qué días atiende</span>
            <div className="grid grid-cols-7 gap-1">
              {DAYS.map(([k, l]) => (
                <label key={k} className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-[var(--hair)] py-1.5 text-[12px] has-[:checked]:border-[var(--pk)] has-[:checked]:bg-[color-mix(in_srgb,var(--pk)_14%,transparent)]">
                  <input type="checkbox" name={`nd${k}`} defaultChecked={!!store[k]?.on} className="h-4 w-4 accent-[var(--pk)]" />
                  {l}
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <label className="space-y-1">
              <span className="muted">Desde</span>
              <input type="time" name="new_from" required defaultValue={d0?.from ?? "09:00"} className={`w-full ${input}`} />
            </label>
            <label className="space-y-1">
              <span className="muted">Hasta</span>
              <input type="time" name="new_to" required defaultValue={d0?.to ?? "18:00"} className={`w-full ${input}`} />
            </label>
          </div>
          <small className="block text-[12px] text-[var(--soft)]">El turnero solo ofrece los horarios en que esta persona atiende. Francos y vacaciones se cargan después en Turnos → Configuración.</small>
        </div>
      )}
    </fieldset>
    </div>
  );
}

/** Aviso: el nombre identifica a cada profesional en la agenda; si se repite o se escribe distinto, los turnos se mezclan. */
export function StaffNameTip() {
  return (
    <p className="rounded-xl border border-[var(--gold-line)] bg-[color-mix(in_srgb,var(--pk)_8%,transparent)] p-2.5 text-[12.5px] leading-snug">
      <b className="block text-[var(--pk)]">Importante: escribí bien el nombre</b>
      Cada profesional tiene su propia agenda. Usá nombre y apellido (o un nombre que no se repita) y escribilo siempre igual. Si cargás a la misma persona dos veces con nombres distintos, el sistema la toma como dos agendas y se pueden superponer turnos.
    </p>
  );
}
