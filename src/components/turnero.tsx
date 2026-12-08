"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dayParts, freeSlots, hm, longDay, visibleDays, zonedMs, type Busy } from "@/lib/slots";
import type { BookingConfig } from "@/types/db";
import { useCart } from "./cart";

type Props = {
  slug: string;
  tz: string;
  config: BookingConfig;
  item: { id: string; name: string; price: number; duration: number; depositPct: number | null; image?: string };
};

/** Turnero: días con horarios libres, mañana / tarde, reservar o agregar al carrito. */
export function Turnero({ slug, tz, config, item }: Props) {
  const router = useRouter();
  const cart = useCart();
  const [busy, setBusy] = useState<Busy[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const fetchBusy = useCallback(async (): Promise<Busy[]> => {
    const from = new Date().toISOString();
    const to = new Date(Date.now() + (Number(config.ahead ?? 30) + 2) * 864e5).toISOString();
    const { data } = await createClient().rpc("bk_busy", { p_slug: slug, p_from: from, p_to: to });
    const fromDb: Busy[] = (data ?? []).map((b) => ({ s: Date.parse(b.s), e: Date.parse(b.e), staff: b.staff_id }));
    // Lo que ya está en el carrito también ocupa lugar.
    const inCart: Busy[] = cart.lines
      .filter((l) => l.s && l.duration)
      .map((l) => ({ s: Date.parse(l.s!), e: Date.parse(l.s!) + l.duration! * 60000, staff: null }));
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
      n: freeSlots({ config, tz, key: k, duration: item.duration, busy }).length,
    }));
  }, [busy, config, tz, item.duration]);

  const current = day && days.some((d) => d.k === day && d.n) ? day : (days.find((d) => d.n)?.k ?? null);
  const slots = current && busy ? freeSlots({ config, tz, key: current, duration: item.duration, busy }) : [];
  const chosen = slot != null && slots.includes(slot) ? slot : null;

  async function add(goCheckout: boolean) {
    if (!current || chosen == null) return;
    const fresh = await fetchBusy();
    setBusy(fresh);
    if (!freeSlots({ config, tz, key: current, duration: item.duration, busy: fresh }).includes(chosen)) {
      setMsg("Ese horario se acaba de ocupar. Elegí otro.");
      setSlot(null);
      return;
    }
    cart.add({
      id: item.id,
      name: item.name,
      kind: "service",
      price: item.price,
      duration: item.duration,
      depositPct: item.depositPct,
      image: item.image,
      s: new Date(zonedMs(current, chosen, tz)).toISOString(),
    });
    router.push(`/${slug}/${goCheckout ? "checkout" : "carrito"}`);
  }

  if (!busy) return <Box>Buscando horarios disponibles…</Box>;
  if (!days.some((d) => d.n))
    return <Box>No hay horarios libres en los próximos días. Escribinos por WhatsApp y te avisamos cuando se libere uno.</Box>;

  const am = slots.filter((m) => m < 13 * 60);
  const pm = slots.filter((m) => m >= 13 * 60);
  const btn = (m: number) => (
    <button
      key={m}
      onClick={() => {
        setSlot(m);
        setMsg(null);
      }}
      className={`rounded-lg border px-3 py-2 text-sm ${m === chosen ? "border-transparent font-semibold text-black" : "border-current/15"}`}
      style={m === chosen ? { background: "var(--brand)" } : undefined}
    >
      {hm(m)}
    </button>
  );

  return (
    <section id="turnero" className="space-y-4 rounded-2xl border border-current/10 p-4">
      <h2 className="font-semibold">Elegí día y horario</h2>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {days.map((d) => {
          const p = dayParts(d.k);
          const on = d.k === current;
          return (
            <button
              key={d.k}
              disabled={!d.n}
              onClick={() => {
                setDay(d.k);
                setSlot(null);
              }}
              className={`flex min-w-14 flex-col items-center rounded-xl border px-2 py-2 text-xs disabled:opacity-30 ${on ? "border-transparent text-black" : "border-current/15"}`}
              style={on ? { background: "var(--brand)" } : undefined}
            >
              <span>{p.dow}</span>
              <b className="text-lg">{p.day}</b>
              <span>{p.month}</span>
            </button>
          );
        })}
      </div>
      {current && <p className="text-sm font-medium">{longDay(current)}</p>}
      {am.length > 0 && (
        <div className="space-y-2">
          <small className="opacity-60">Mañana</small>
          <div className="flex flex-wrap gap-2">{am.map(btn)}</div>
        </div>
      )}
      {pm.length > 0 && (
        <div className="space-y-2">
          <small className="opacity-60">Tarde</small>
          <div className="flex flex-wrap gap-2">{pm.map(btn)}</div>
        </div>
      )}
      {chosen != null && current && (
        <p className="rounded-lg bg-current/5 p-3 text-sm">
          <b>{longDay(current)}</b>
          <br />
          {hm(chosen)} a {hm(chosen + item.duration)} h
        </p>
      )}
      {msg && <p className="text-sm text-red-400">{msg}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          disabled={chosen == null}
          onClick={() => add(true)}
          className="rounded-xl p-3 font-semibold text-black disabled:opacity-40"
          style={{ background: "var(--brand)" }}
        >
          {chosen == null ? "Elegí un horario" : "Reservar turno"}
        </button>
        <button disabled={chosen == null} onClick={() => add(false)} className="rounded-xl border border-current/20 p-3 disabled:opacity-40">
          Agregar al carrito
        </button>
      </div>
    </section>
  );
}

function Box({ children }: { children: React.ReactNode }) {
  return <section className="rounded-2xl border border-current/10 p-4 text-sm opacity-80">{children}</section>;
}

/** Botón para productos (sin turno). */
export function AddProduct({
  slug,
  item,
}: {
  slug: string;
  item: { id: string; name: string; price: number; image?: string };
}) {
  const router = useRouter();
  const cart = useCart();
  return (
    <button
      onClick={() => {
        cart.add({ ...item, kind: "product", duration: null, depositPct: null });
        router.push(`/${slug}/carrito`);
      }}
      className="w-full rounded-xl p-3 font-semibold text-black"
      style={{ background: "var(--brand)" }}
    >
      Agregar al carrito
    </button>
  );
}
