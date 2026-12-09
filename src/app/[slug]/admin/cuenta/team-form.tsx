"use client";

import { useActionState } from "react";
import { PERMS } from "@/lib/perms";
import { inviteMember } from "./actions";

/** Sumar a alguien del equipo: email, contraseña y qué secciones puede usar. */
export function TeamForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(inviteMember.bind(null, slug), null);
  const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  return (
    <form action={action} className="card space-y-2.5 p-4 text-sm">
      <h3 className="font-semibold">➕ Sumar a alguien</h3>
      <div className="grid grid-cols-2 gap-2">
        <input name="name" maxLength={60} placeholder="Nombre" className={f} />
        <input name="email" type="email" required placeholder="Email" className={f} />
      </div>
      <input name="password" type="text" minLength={8} placeholder="Contraseña para entrar (mín. 8)" className={f} />
      <p className="muted text-xs">Si esa persona ya tiene cuenta en Mats, entra con su contraseña de siempre.</p>
      <div className="grid grid-cols-2 gap-1.5">
        {PERMS.map((p) => (
          <label key={p.key} className="flex items-center gap-2 rounded-lg border border-[var(--hair)] px-2.5 py-2">
            <input type="checkbox" name={`p_${p.key}`} defaultChecked={p.key === "turnos"} className="h-4 w-4 accent-[var(--pk)]" />
            {p.label}
          </label>
        ))}
      </div>
      <button disabled={pending} className="btn btn-primary">
        {pending ? "Sumando…" : "Sumar al equipo"}
      </button>
      {state?.ok && <p className="text-emerald-300">Listo. Ya puede entrar en mats-multi.matiaslaferrere12.workers.dev/login con ese email.</p>}
      {state?.error && <p className="text-red-300">{state.error}</p>}
    </form>
  );
}
