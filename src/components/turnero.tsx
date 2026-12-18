"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dayParts, freeSlots, hm, longDay, visibleDays, zonedMs, type Busy } from "@/lib/slots";
import type { BookingConfig, StaffHours } from "@/types/db";
import { useCart } from "./cart";
import { IconArrow, IconCal, IconCart, IconCheck } from "./icons";
import { waPhone } from "@/lib/whatsapp";

type Props = {
  slug: string;
  whatsapp?: string;
  waitlistForm?: boolean;
  tz: string;
  config: BookingConfig;
  item: { id: string; name: string; price: number; duration: number; depositPct: number | null; image?: string; staff?: string | null; hours?: StaffHours | null; pros?: Pro[] };
  /** Dentro del checkout: se agrega y se queda en la compra (sin cambiar de página). */
  onAdded?: () => void;
};

/** Profesional que hace el servicio (cuando son varios, el cliente elige con quién). */
export type Pro = { id: string; name: string; hours: StaffHours | null };

/** Turnero: días con horarios libres, mañana / tarde, reservar o agregar al carrito. */
export function Turnero({ slug, tz, config, item, whatsapp, waitlistForm, onAdded }: Props) {
  const router = useRouter();
  const cart = useCart();
  const [busy, setBusy] = useState<Busy[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  // Varios profesionales: «any» = cualquiera que esté libre (se asigna el primero libre).
  const multi = (item.pros?.length ?? 0) > 1 ? item.pros! : null;
  const [who, setWho] = useState<string>("any");
  const team = useMemo<{ id: string | null; hours: StaffHours | null }[]>(
    () => (multi ? multi.filter((p) => who === "any" || p.id === who).map((p) => ({ id: p.id, hours: p.hours })) : [{ id: item.staff ?? null, hours: item.hours ?? null }]),
    [multi, who, item.staff, item.hours],
  );
  /** Horarios libres del día para el equipo elegido (unión) y, por horario, quién queda libre. */
  const slotsOf = useCallback(
    (key: string, b: Busy[]) => {
      const by = new Map<number, string | null>();
      for (const p of team) for (const m of freeSlots({ config, tz, key, duration: item.duration, busy: b, staff: p.id, hours: p.hours })) if (!by.has(m)) by.set(m, p.id);
      return by;
    },
    [team, config, tz, item.duration],
  );

  const fetchBusy = useCallback(async (): Promise<Busy[]> => {
    const from = new Date().toISOString();
    const to = new Date(Date.now() + (Number(config.ahead ?? 30) + 2) * 864e5).toISOString();
    const { data } = await createClient().rpc("bk_busy", { p_slug: slug, p_from: from, p_to: to });
    const fromDb: Busy[] = (data ?? []).map((b) => ({ s: Date.parse(b.s), e: Date.parse(b.e), staff: b.staff_id }));
    // Lo que ya está en el carrito también ocupa lugar.
    const inCart: Busy[] = cart.lines
      .filter((l) => l.s && l.duration)
      .map((l) => ({ s: Date.parse(l.s!), e: Date.parse(l.s!) + l.duration! * 60000, staff: l.staff ?? null }));
    return [...fromDb, ...inCart];
  }, [slug, config.ahead, cart.lines]);

  useEffect(() => {
    if (!cart.ready) return;
    let alive = true;
    fetchBusy().then((b) => alive && setBusy(b));
    return () => {
      alive = false;
    };
  }, [cart.ready, fetchBusy]);

  const days = useMemo(() => {
    if (!busy) return [];
    return visibleDays(config, tz).map((k) => ({
      k,
      n: slotsOf(k, busy).size,
    }));
  }, [busy, config, tz, slotsOf]);

  const current = day && days.some((d) => d.k === day && d.n) ? day : (days.find((d) => d.n)?.k ?? null);
  const slots = current && busy ? [...slotsOf(current, busy).keys()].sort((a, b) => a - b) : [];
  const chosen = slot != null && slots.includes(slot) ? slot : null;

  async function add(goCheckout: boolean) {
    if (!current || chosen == null) return;
    const fresh = await fetchBusy();
    setBusy(fresh);
    const free = slotsOf(current, fresh);
    if (!free.has(chosen)) {
      setMsg("Ese horario se acaba de ocupar. Elegí otro.");
      setSlot(null);
      return;
    }
    const staff = free.get(chosen) ?? null;
    cart.add({
      id: item.id,
      name: item.name,
      kind: "service",
      price: item.price,
      duration: item.duration,
      depositPct: item.depositPct,
      image: item.image,
      s: new Date(zonedMs(current, chosen, tz)).toISOString(),
      staff,
      ...(multi ? { pick: who, staffName: multi.find((p) => p.id === staff)?.name } : {}),
    });
    if (onAdded) return onAdded();
    router.push(`/${slug}/${goCheckout ? "checkout" : "carrito"}`);
  }

  const waitlist = waitlistForm ? (
    <WaitlistForm slug={slug} item={item} />
  ) : whatsapp ? (
    <a
      className="btn btn-dashed"
      target="_blank"
      rel="noopener"
      href={`https://wa.me/${waPhone(whatsapp)}?text=${encodeURIComponent(`Hola! Quiero anotarme en la lista de espera para ${item.name}.`)}`}
    >
      ⏳ ¿No encontrás horario? Anotate en la lista de espera
    </a>
  ) : null;

  if (!busy) return <Box>Buscando horarios disponibles…</Box>;
  if (!days.some((d) => d.n))
    return (
      <>
        <Box>No hay horarios libres en los próximos días.</Box>
        {waitlist}
      </>
    );

  const am = slots.filter((m) => m < 13 * 60);
  const pm = slots.filter((m) => m >= 13 * 60);
  const btn = (m: number) => (
    <button
      key={m}
      onClick={() => {
        setSlot(m);
        setMsg(null);
      }}
      className={`slot ${m === chosen ? "on" : ""}`}
    >
      {hm(m)}
    </button>
  );

  return (
    <section id="turnero" className="card scroll-mt-20 space-y-2.5 px-2.5 pb-3 pt-2.5">
      {multi && (
        <div className="space-y-1.5">
          <h2 className="font-head text-[15px] font-semibold">¿Con quién?</h2>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {[{ id: "any", name: "Cualquiera" }, ...multi].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setWho(p.id);
                  setSlot(null);
                  setDay(null);
                }}
                className={`slot !w-auto shrink-0 whitespace-nowrap !px-3.5 ${who === p.id ? "on" : ""}`}
              >
                {p.id === "any" ? "✨ " : ""}
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <h2 className="font-head flex items-center gap-2 text-[15px] font-semibold">
        <IconCal size={20} /> Elegí día y horario
      </h2>
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-0.5 pb-1.5 pt-0.5">
        {days.map((d) => {
          const p = dayParts(d.k);
          const on = d.k === current;
          const mo = Number(d.k.slice(5, 7)) - 1;
          return (
            <button
              key={d.k}
              disabled={!d.n}
              data-m={mo}
              style={{ "--mc": MONTH_TINT[mo] } as React.CSSProperties}
              onClick={() => {
                setDay(d.k);
                setSlot(null);
              }}
              className={`day ${on ? "on" : ""}`}
            >
              <small>{p.dow}</small>
              <b className="text-[22px] font-semibold leading-none">{p.day}</b>
              <small>{p.month}</small>
            </button>
          );
        })}
      </div>
      {current && <p className="text-sm font-semibold">{longDay(current)}</p>}
      {am.length > 0 && (
        <div className="space-y-1.5">
          <small className="muted text-xs uppercase tracking-wide">Mañana</small>
          <div className="grid grid-cols-5 gap-1.5">{am.map(btn)}</div>
        </div>
      )}
      {pm.length > 0 && (
        <div className="space-y-1.5">
          <small className="muted text-xs uppercase tracking-wide">Tarde</small>
          <div className="grid grid-cols-5 gap-1.5">{pm.map(btn)}</div>
        </div>
      )}
      {chosen != null && current && (
        <p className="flex items-center gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s2)] px-2.5 py-1.5 text-[13px] text-[var(--ink)]">
          <IconCheck size={18} className="brand" />
          <span>
            <b>{longDay(current)}</b>
            <br />
            {hm(chosen)} a {hm(chosen + item.duration)} h
            {multi && busy && (
              <>
                <br />
                Con <b>{multi.find((p) => p.id === slotsOf(current, busy).get(chosen))?.name ?? "el equipo"}</b>
              </>
            )}
          </span>
        </p>
      )}
      {msg && <p className="text-sm text-red-400">{msg}</p>}
      <button disabled={chosen == null} onClick={() => add(true)} className="btn btn-primary !min-h-[42px] !font-sans !font-bold !text-[15px]">
        <IconCal size={20} />
        <span className="flex-1">{chosen == null ? "Elegí un horario" : onAdded ? "Sumar a mi compra" : "Reservar turno"}</span>
        <IconArrow />
      </button>
      {!onAdded && (
        <button disabled={chosen == null} onClick={() => add(false)} className="btn !min-h-[38px] border border-[var(--hair)] !font-sans !text-[15px]">
          <IconCart size={20} /> Agregar al carrito
        </button>
      )}
      {!onAdded && waitlist}
    </section>
  );
}

/** Un tono suave por mes: el cliente nota cuándo cambia de mes sin perder la estética. */
const MONTH_TINT = ["#e8b4b8", "#b9a3e3", "#9fd3c7", "#f2c879", "#a7c7e7", "#e6a57e", "#c5e1a5", "#f0a6ca", "#d4aa55", "#e4a672", "#9bb8d3", "#cfa9e0"];

function Box({ children }: { children: React.ReactNode }) {
  return <section className="card p-4 text-sm muted">{children}</section>;
}

/** Anotarse en la lista de espera (el negocio la ve en Turnos → Espera). */
function WaitlistForm({ slug, item }: { slug: string; item: { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ n: "", te: "", pref: "" });
  const [state, setState] = useState<"idle" | "sending" | "ok" | string>("idle");
  if (state === "ok")
    return <p className="card p-3 text-center text-sm">✅ ¡Listo! Te anotamos. Si se libera un horario te avisamos por WhatsApp.</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-dashed">
        ⏳ ¿No encontrás horario? Anotate en la lista de espera
      </button>
    );
  async function send() {
    setState("sending");
    const { error } = await createClient().rpc("wl_join", { p_slug: slug, p_item: item.id, p_name: f.n, p_phone: f.te, p_pref: f.pref });
    if (!error) return setState("ok");
    setState(
      error.message.includes("DEMASIADOS")
        ? "Ya estás anotada en la lista. Te avisamos apenas se libere."
        : error.message.includes("FALTAN")
          ? "Completá tu nombre y WhatsApp."
          : "No se pudo anotar. Probá de nuevo.",
    );
  }
  const input = "w-full rounded-xl border border-[var(--hair)] bg-[var(--s2)] px-3 py-2.5 text-sm";
  return (
    <section className="card space-y-2 p-3">
      <h3 className="text-[15px] font-semibold">⏳ Lista de espera · {item.name}</h3>
      <input className={input} placeholder="Tu nombre" maxLength={80} value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} />
      <input className={input} placeholder="Tu WhatsApp" inputMode="tel" maxLength={30} value={f.te} onChange={(e) => setF({ ...f, te: e.target.value })} />
      <input className={input} placeholder="¿Qué días u horarios te quedan bien? (opcional)" maxLength={200} value={f.pref} onChange={(e) => setF({ ...f, pref: e.target.value })} />
      {state !== "idle" && state !== "sending" && <p className="text-sm text-red-400">{state}</p>}
      <button type="button" disabled={state === "sending"} onClick={send} className="btn btn-primary !min-h-10">
        {state === "sending" ? "Anotando…" : "Anotarme"}
      </button>
    </section>
  );
}

/** Botón para productos (sin turno). Con onAdded (checkout) se elige la cantidad y se queda en la compra. */
export function AddProduct({
  slug,
  item,
  max = 20,
  onAdded,
}: {
  slug: string;
  item: { id: string; name: string; price: number; image?: string };
  max?: number;
  onAdded?: () => void;
}) {
  const router = useRouter();
  const cart = useCart();
  const [q, setQ] = useState(1);
  const top = Math.max(1, Math.min(50, max || 20));
  return (
    <div className="space-y-3">
      {onAdded && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--hair)] bg-[var(--s2)] px-3 py-2">
          <span className="text-sm font-semibold">Cantidad</span>
          <span className="flex items-center gap-3">
            <button type="button" onClick={() => setQ(Math.max(1, q - 1))} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--hair)] text-lg" aria-label="Menos">
              −
            </button>
            <b className="w-6 text-center tabular-nums">{q}</b>
            <button type="button" onClick={() => setQ(Math.min(top, q + 1))} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--hair)] text-lg" aria-label="Más">
              +
            </button>
          </span>
        </div>
      )}
      <button
        onClick={() => {
          cart.add({ ...item, kind: "product", duration: null, depositPct: null, q });
          if (onAdded) return onAdded();
          router.push(`/${slug}/carrito`);
        }}
        className="btn btn-primary"
      >
        <IconCart /> {onAdded ? "Sumar a mi compra" : "Agregar al carrito"}
      </button>
    </div>
  );
}
