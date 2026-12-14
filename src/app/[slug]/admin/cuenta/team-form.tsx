"use client";

import { useActionState, useState } from "react";
import { PERMS } from "@/lib/perms";
import { waLink } from "@/lib/whatsapp";
import { inviteMember } from "./actions";
import { Soc } from "@/components/icons";

const LOGIN = "https://mats-multi.multimats.workers.dev/login";

/** Sumar a alguien del equipo: email, contraseña y qué secciones puede usar, con la explicación paso a paso. */
export function TeamForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(inviteMember.bind(null, slug), null);
  const [sent, setSent] = useState<{ name: string; email: string; pass: string; wa: string } | null>(null);
  const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  const msg = sent
    ? `Hola${sent.name ? " " + sent.name.split(" ")[0] : ""}! Te sumé al panel de mi negocio en Multi Mats.\n\n1. Entrá a ${LOGIN}\n2. Email: ${sent.email}\n3. Contraseña: ${sent.pass || "la que ya usás en Multi Mats"}\n\nAdentro vas a ver solo las secciones que te habilité. Si la contraseña no te anda, tocá «¿Olvidaste tu contraseña?».`
    : "";
  return (
    <form
      action={action}
      onSubmit={(e) => {
        const d = new FormData(e.currentTarget);
        setSent({ name: String(d.get("name") ?? ""), email: String(d.get("email") ?? "").trim().toLowerCase(), pass: String(d.get("password") ?? ""), wa: String(d.get("wa") ?? "") });
      }}
      className="card space-y-2.5 p-4 text-sm"
    >
      <h3 className="font-semibold">➕ Sumar a alguien al equipo</h3>
      <div className="space-y-1.5 rounded-xl border border-[var(--line)] p-3 text-[13px] leading-relaxed">
        <b className="block">¿Para qué sirve?</b>
        <p className="muted">
          Para que otra persona (una recepcionista, un profesional o quien te ayude) entre a <b>tu panel</b> con su propio usuario, sin darle tu contraseña. Vos elegís qué secciones ve: por ejemplo, solo Turnos. Tus clientes no ven nada de esto.
        </p>
        <b className="block pt-1">¿Cómo entra la persona?</b>
        <ol className="muted list-decimal space-y-0.5 pl-5">
          <li>Completás su nombre, su email y una contraseña, y tildás qué puede usar.</li>
          <li>Tocás «Sumar al equipo» y le mandás los datos por WhatsApp con el botón que aparece.</li>
          <li>La persona entra a <b>{LOGIN.replace("https://", "")}</b> con ese email y esa contraseña, y ve solo lo que habilitaste.</li>
        </ol>
        <p className="muted text-[12px]">Podés cambiar sus permisos o quitarla cuando quieras (arriba de este cuadro).</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input name="name" maxLength={60} placeholder="Nombre" className={f} />
        <input name="email" type="email" required placeholder="Email" className={f} />
      </div>
      <input name="password" type="text" minLength={8} placeholder="Contraseña para entrar (mín. 8)" className={f} />
      <input name="wa" inputMode="tel" placeholder="Su WhatsApp (opcional, para mandarle el acceso)" className={f} />
      <p className="muted text-xs">Si esa persona ya tiene cuenta en Multi Mats, entra con su contraseña de siempre.</p>
      <b className="block text-[13px]">¿Qué secciones puede usar?</b>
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
      {state?.ok && sent && (
        <div className="space-y-2 rounded-xl border border-emerald-400/40 p-3">
          <p className="text-emerald-300">Listo. Ahora mandale sus datos para entrar:</p>
          <a href={waLink(sent.wa || "", msg)} target="_blank" rel="noopener" className="btn btn-primary w-full">
            <Soc k="wa" size={22} /> Mandarle el acceso por WhatsApp
          </a>
        </div>
      )}
      {state?.error && <p className="text-red-300">{state.error}</p>}
    </form>
  );
}
