"use client";

import Link from "@/components/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const ERR: Record<string, string> = {
  FALTAN_DATOS: "Completá el nombre del negocio y tu nombre.",
  LINK_INVALIDO: "El link solo puede tener letras minúsculas, números y guiones (de 3 a 30).",
  LINK_USADO: "Ese link ya está en uso. Probá con otro (por ejemplo, sumale tu ciudad).",
  EMAIL_INVALIDO: "Revisá el email.",
  TELEFONO_INVALIDO: "Revisá el WhatsApp: con código de área, sin 0 ni 15.",
  DEMASIADAS_SOLICITUDES: "Hay muchas altas en este momento. Probá de nuevo en unos minutos.",
  TELEFONO_USADO: "Ese WhatsApp ya usó la prueba gratis. Si querés activar un plan, escribinos y te ayudamos.",
  EMAIL_USADO: "Ese email ya tiene una cuenta en Multi Mats. Entrá con tu usuario o escribinos para activar un plan.",
  DISPOSITIVO_USADO: "Desde este dispositivo ya se usó la prueba gratis. Si querés activar un plan, escribinos y te ayudamos.",
};

/** Identificador del dispositivo (una prueba gratis por dispositivo). */
export function deviceId() {
  try {
    let d = localStorage.getItem("mats-dev");
    if (!d) {
      d = crypto.randomUUID();
      localStorage.setItem("mats-dev", d);
    }
    document.cookie = `mats-dev=${d}; path=/; max-age=63072000; samesite=lax`;
    return d;
  } catch {
    return null;
  }
}

const KINDS = [
  { k: "pro", t: "Tienda de turnos", d: "Reservas, señas y clientes" },
  { k: "academia", t: "Academia online", d: "Cursos con campus y certificado" },
  { k: "total", t: "Las dos", d: "Turnos y academia juntos" },
] as const;

export const toSlug = (s: string) =>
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
  const [kind, setKind] = useState<string>("pro");
  // Desde la página de ventas (?plan=academia) llega con el plan ya elegido.
  useEffect(() => {
    const p = new URLSearchParams(location.search).get("plan");
    if (p && ["pro", "academia", "total"].includes(p)) {
      const t = setTimeout(() => setKind(p), 0);
      return () => clearTimeout(t);
    }
  }, []);
  const [done, setDone] = useState<{ slug: string; days: number; email: string } | null>(null);
  const [err, setErr] = useState("");
  const link = touched ? slug : toSlug(name);
  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-3 text-[15px] text-[var(--ink)]";

  if (state === "ok" && done)
    return (
      <div className="card space-y-3 p-5 text-center">
        <h2 className="title-grad text-[28px]">Tu prueba ya está activa</h2>
        <p className="text-[14.5px] text-[var(--soft)]">
          Te mandamos tu usuario y tu clave a <b className="text-[var(--ink)]">{done.email}</b>. Tenés {done.days} días gratis. Si no lo ves en unos minutos, revisá spam o promociones.
        </p>
        <Link href={`/login?next=/${done.slug}/admin`} className="btn btn-primary">
          Entrar a mi panel
        </Link>
        <Link href={`/${done.slug}`} className="btn btn-outline">
          Ver mi tienda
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
        let ref = new URLSearchParams(window.location.search).get("ref");
        try {
          ref ||= sessionStorage.getItem("mats-ref");
        } catch {}
        const email = String(f.get("email") ?? "").trim().toLowerCase();
        const { data, error } = await createClient().rpc("signup_trial", {
          p_business: name,
          p_slug: link,
          p_owner: String(f.get("owner") ?? ""),
          p_email: email,
          p_phone: String(f.get("phone") ?? ""),
          p_city: String(f.get("city") ?? ""),
          p_ref: ref && /^[a-z0-9-]{2,40}$/.test(ref) ? ref : null,
          p_device: deviceId(),
          p_tier: kind,
        });
        if (error) {
          const k = Object.keys(ERR).find((x) => error.message.includes(x));
          setErr(k ? ERR[k] : "No se pudo enviar. Probá de nuevo en un rato.");
          setState("idle");
          return;
        }
        setDone({ slug: data?.slug ?? link, days: data?.days ?? 15, email });
        setState("ok");
      }}
    >
      <div className="space-y-1 text-sm">
        <span className="muted">¿Qué querés armar?</span>
        <div className="grid grid-cols-3 gap-2">
          {KINDS.map((x) => (
            <button
              type="button"
              key={x.k}
              onClick={() => setKind(x.k)}
              className={`rounded-xl border p-2.5 text-left ${kind === x.k ? "border-[var(--pk)] bg-[var(--s1)]" : "border-[var(--line)]"}`}
            >
              <b className="block text-[13.5px] leading-tight">{x.t}</b>
              <small className="muted block text-[11.5px] leading-tight">{x.d}</small>
            </button>
          ))}
        </div>
      </div>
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
        {state === "sending" ? "Creando tu cuenta…" : "Crear mi cuenta gratis"}
      </button>
      <p className="muted text-center text-xs">Sin tarjeta. Sin comisión por venta. Te llega el acceso por mail al instante.</p>
      <p className="muted text-center text-[11px]">En «actividad reciente» de nuestra web podemos mostrar solo tu nombre de pila y la inicial del apellido. Si no querés, avisanos y lo sacamos.</p>
      <p className="muted text-center text-[11px]">
        Al crear tu cuenta aceptás la{" "}
        <a href="/legal" target="_blank" className="text-[var(--pk)] underline-offset-2 hover:underline">
          política de privacidad y las condiciones de uso
        </a>
        .
      </p>
    </form>
  );
}
