"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const ERR: Record<string, string> = {
  FALTAN_DATOS: "Completá el nombre del negocio y tu nombre.",
  LINK_INVALIDO: "El link solo puede tener letras minúsculas, números y guiones (de 3 a 30).",
  LINK_USADO: "Ese link ya está en uso. Probá con otro (por ejemplo, sumale tu ciudad).",
  EMAIL_INVALIDO: "Revisá el email.",
  TELEFONO_INVALIDO: "Revisá el WhatsApp: con código de área, sin 0 ni 15.",
  DEMASIADAS_SOLICITUDES: "Ya recibimos tu solicitud. Te escribimos por WhatsApp en breve.",
};

const toSlug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);

export function SignupForm() {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "ok">("idle");
  const [err, setErr] = useState("");
  const link = touched ? slug : toSlug(name);
  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-3 text-[15px] text-[var(--ink)]";

  if (state === "ok")
    return (
      <div className="card space-y-3 p-5 text-center">
        <p className="text-[40px]">🎉</p>
        <h2 className="title-grad text-[28px]">¡Listo, recibimos tus datos!</h2>
        <p className="text-[14.5px] text-[var(--soft)]">En breve te escribimos por WhatsApp con el acceso a tu panel. Mientras tanto, mirá cómo queda una tienda:</p>
        <Link href="/demo" className="btn btn-primary">
          Ver tienda demo
        </Link>
      </div>
    );

  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setErr("");
        setState("sending");
        const { error } = await createClient().rpc("signup_request", {
          p_business: name,
          p_slug: link,
          p_owner: String(f.get("owner") ?? ""),
          p_email: String(f.get("email") ?? ""),
          p_phone: String(f.get("phone") ?? ""),
          p_city: String(f.get("city") ?? ""),
        });
        if (error) {
          const k = Object.keys(ERR).find((x) => error.message.includes(x));
          setErr(k ? ERR[k] : "No se pudo enviar. Probá de nuevo en un rato.");
          setState("idle");
          return;
        }
        // Referido: si llegó con el link de otra tienda (?ref=...), queda anotado.
        const ref = new URLSearchParams(window.location.search).get("ref");
        if (ref && /^[a-z0-9-]{2,40}$/.test(ref)) await createClient().rpc("signup_ref", { p_slug: link, p_ref: ref });
        setState("ok");
      }}
    >
      <label className="block space-y-1 text-sm">
        <span className="muted">Nombre del negocio</span>
        <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Estética Sofía" className={field} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="muted">Link de tu tienda</span>
        <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--s1)] pl-3">
          <span className="text-[13px] text-[var(--soft)]">…/</span>
          <input
            required
            value={link}
            onChange={(e) => {
              setTouched(true);
              setSlug(toSlug(e.target.value));
            }}
            placeholder="estetica-sofia"
            className="min-w-0 flex-1 bg-transparent p-3 text-[15px] text-[var(--ink)] outline-none"
          />
        </div>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="muted">Tu nombre</span>
        <input name="owner" required maxLength={60} className={field} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="muted">Email (va a ser tu usuario)</span>
        <input name="email" type="email" required maxLength={120} className={field} />
      </label>
      <div className="grid grid-cols-[1.3fr_1fr] gap-2">
        <label className="block space-y-1 text-sm">
          <span className="muted">WhatsApp</span>
          <input name="phone" type="tel" required inputMode="tel" placeholder="11 2233 4455" className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="muted">Ciudad</span>
          <input name="city" maxLength={60} className={field} />
        </label>
      </div>
      {err && <p className="card border-red-400/40 p-3 text-sm text-red-300">{err}</p>}
      <button disabled={state === "sending"} className="btn btn-primary !min-h-14 text-[16px]">
        {state === "sending" ? "Enviando…" : "Quiero mi prueba gratis"}
      </button>
      <p className="muted text-center text-xs">Sin tarjeta. Sin comisión por venta.</p>
    </form>
  );
}
