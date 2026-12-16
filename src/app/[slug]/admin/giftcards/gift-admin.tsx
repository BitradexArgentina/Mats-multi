"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { GiftCardView, downloadGift } from "@/components/gift-card";
import { formatPrice } from "@/lib/format";
import { GCS, gcClean, gcFD, gcFDT, gcFmt, gcMsgSend, gcState } from "@/lib/giftcard";
import { waLink } from "@/lib/whatsapp";
import type { GiftCard, GiftCfg } from "@/types/db";
import { gcCfgAction, gcExpiryAction, gcNewAction, gcSetAction, gcUseAction } from "./actions";
import { Soc } from "@/components/icons";

type Svc = { id: string; name: string; price: number };
type Props = {
  slug: string;
  name: string;
  logo?: string;
  currency: string;
  address: string;
  owner: boolean;
  payOk: boolean;
  cfg: GiftCfg;
  list: GiftCard[];
  services: Svc[];
};
type Look = { code: string; kind: "monto" | "servicio"; svc: string; amount: number; para: string; de: string; msg: string; expires_at: string | null; fmt: string; tel: string };

const look = (g: GiftCard): Look => ({
  code: g.code,
  kind: g.kind,
  svc: g.svc,
  amount: Number(g.initial),
  para: g.to_name,
  de: g.from_name,
  msg: g.msg,
  expires_at: g.expires_at,
  fmt: g.fmt,
  tel: g.tel,
});

const chip = "rounded-full border px-3 py-1.5 text-[12.5px] font-semibold";
const C = {
  ok: `${chip} border-emerald-400/45 bg-emerald-400/[.08] text-emerald-200`,
  w: `${chip} border-amber-400/45 bg-amber-400/[.08] text-amber-200`,
  x: `${chip} border-red-400/45 text-red-300`,
  n: `${chip} border-[var(--gold-line)]`,
};
const inp = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 sm:items-center" onClick={onClose}>
      <div className="store max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[var(--gold-line)] bg-[var(--bg)] p-4 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="space-y-3">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function GiftAdmin(p: Props) {
  const router = useRouter();
  const [, start] = useTransition();
  const $ = (n: number) => formatPrice(Number(n), p.currency);
  const [toast, setToast] = useState("");
  const [det, setDet] = useState<GiftCard | null>(null);
  const [use, setUse] = useState<string | null>(null);
  const [exp, setExp] = useState<GiftCard | null>(null);
  const [nw, setNw] = useState(false);
  const [printG, setPrintG] = useState<Look | null>(null);

  const say = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(""), 2600);
  };
  const refresh = () => start(() => router.refresh());
  const site = typeof location === "undefined" ? "" : location.origin;

  const pend = p.list.filter((g) => gcState(g) === "pendiente");
  const act = p.list.filter((g) => gcState(g) === "activa");
  const old = p.list.filter((g) => !["pendiente", "activa"].includes(gcState(g)));
  const saldo = act.reduce((a, g) => a + Number(g.balance || 0), 0);

  async function setSt(g: GiftCard, s: "activa" | "anulada") {
    if (s === "anulada" && !confirm("¿Anular esta gift card? Ya no se va a poder usar.")) return;
    const r = await gcSetAction(p.slug, g.id, s);
    if (r.error) return say("No se pudo actualizar.");
    say(s === "activa" ? "Gift card activada ✓ Mandala con «Enviar»." : "Listo");
    setDet(null);
    refresh();
  }

  function print(g: Look) {
    setPrintG(g);
    setTimeout(() => {
      document.body.classList.add("gc-printing");
      const done = () => {
        document.body.classList.remove("gc-printing");
        window.removeEventListener("afterprint", done);
      };
      window.addEventListener("afterprint", done);
      window.print();
      setTimeout(done, 1500);
    }, 900);
  }

  const send = (g: Look) => waLink(g.tel, gcMsgSend(g, site, p.slug, p.address, p.name));
  const askProof = (g: GiftCard) =>
    waLink(
      g.tel,
      `¡Hola ${g.from_name.split(" ")[0]}! 💜 Vimos tu pedido de gift card para ${g.to_name} (${gcFmt(g.code)}) por ${$(Number(g.charge ?? g.initial))}. ¿Nos mandás el comprobante así la activamos? 🎁\n\n¡Gracias por elegir *${p.name}*! ✨`,
    );

  const item = (g: GiftCard) => {
    const s = gcState(g);
    const gift = g.kind === "servicio" && g.svc;
    const L = look(g);
    return (
      <article key={g.id} className={`card space-y-2 !rounded-xl px-3.5 py-3 text-sm ${s === "activa" ? "" : s === "pendiente" ? "!border-amber-400/40" : "opacity-60"}`}>
        <button type="button" onClick={() => setDet(g)} className="block w-full text-left">
          <b className="block">
            🎁 {g.to_name} <small className="muted font-normal">de {g.from_name} · ver detalle ›</small>
          </b>
          <span className="block text-[13px]">
            {gift ? `💅 ${g.svc} · ` : ""}
            {s === "activa" && Number(g.balance) !== Number(g.initial) ? `Saldo ${$(g.balance)} de ${$(g.initial)}` : $(g.initial)} ·{" "}
            <code className="font-mono tracking-wider text-[var(--pk)]">{gcFmt(g.code)}</code>
          </span>
          <small className="muted block text-[12px]">
            {g.fmt === "fisica" ? "🎀 Impresa" : "📲 Digital"} · {g.pay === "studio" ? "Vendida en el local" : g.pay === "mp" ? "Mercado Pago" : "Transferencia"} · {gcFD(g.created_at)}
            {g.wa_at && s === "pendiente" ? " · 💬 mandó comprobante" : ""}
            {s === "activa" && g.expires_at ? ` · vence el ${gcFD(g.expires_at)}` : ""}
          </small>
        </button>
        <div className="flex flex-wrap gap-1.5">
          {s === "pendiente" && (
            <>
              <button type="button" className={C.ok} onClick={() => setSt(g, "activa")}>
                ✓ Pago recibido
              </button>
              {g.tel && (
                <a className={C.n} href={askProof(g)} target="_blank" rel="noopener">
                  <Soc k="wa" size={18} className="mr-1" /> WhatsApp
                </a>
              )}
              <button type="button" className={C.x} onClick={() => setSt(g, "anulada")}>
                Anular
              </button>
            </>
          )}
          {s === "activa" && (
            <>
              {g.tel && (
                <a className={C.ok} href={send(L)} target="_blank" rel="noopener">
                  📲 Enviar
                </a>
              )}
              <button type="button" className={C.n} onClick={() => print(L)}>
                🖨️ Imprimir
              </button>
              <button type="button" className={C.w} onClick={() => setUse(g.code)}>
                🎟️ Descontar
              </button>
              <button type="button" className={C.n} onClick={() => setExp(g)}>
                📅 Vence
              </button>
              <button type="button" className={C.x} onClick={() => setSt(g, "anulada")}>
                Anular
              </button>
            </>
          )}
          {s === "vencida" && (
            <button type="button" className={C.n} onClick={() => setExp(g)}>
              📅 Vencimiento
            </button>
          )}
        </div>
      </article>
    );
  };

  const group = ({ id, icon, title, sub, items, open, empty }: { id: string; icon: string; title: string; sub: string; items: GiftCard[]; open: boolean; empty: string }) => (
    <details id={id} open={open} className="card !rounded-xl px-3.5 py-3">
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <span className="text-xl">{icon}</span>
        <span>
          <b className="block">{title}</b>
          <small className="muted text-[12.5px]">{sub}</small>
        </span>
      </summary>
      <div className="mt-3 space-y-2">{items.length ? items.map(item) : <p className="muted text-sm">{empty}</p>}</div>
    </details>
  );

  return (
    <div className="space-y-4">
      <h1 className="title-grad text-3xl">🎁 Gift cards</h1>
      <p className="card p-3.5 text-[13.5px] text-[var(--soft)]">
        Tus clientes compran una gift card para regalar (un monto o un servicio). Vos confirmás el pago y se activa con un código. La pueden usar al reservar online o en el local.
      </p>
      {!p.payOk && <p className="card !border-amber-400/40 p-3.5 text-[13.5px] text-amber-200">⚠️ Cargá tus datos de pago (Más → Cómo te pagan) para que se muestren en la página.</p>}

      <div className="grid grid-cols-3 gap-2 text-center">
        <a href="#gcp" className={`card !rounded-xl px-2 py-2.5 ${pend.length ? "!border-amber-400/50" : ""}`}>
          <b className="block text-2xl">{pend.length}</b>
          <small className="muted text-[12px]">Por confirmar</small>
        </a>
        <a href="#gca" className="card !rounded-xl px-2 py-2.5">
          <b className="block text-2xl">{act.length}</b>
          <small className="muted text-[12px]">Activas</small>
        </a>
        <div className="card !rounded-xl px-2 py-2.5">
          <b className="block text-[16px] leading-8">{$(saldo)}</b>
          <small className="muted text-[12px]">Saldo sin usar</small>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-primary !min-h-11 text-[14px]" onClick={() => setNw(true)}>
          + Crear gift card
        </button>
        <button type="button" className="btn btn-outline !min-h-11 text-[14px]" onClick={() => setUse("")}>
          🎟️ Usar una gift card
        </button>
      </div>

      {group({ id: "gcp", icon: "⏳", title: `Por confirmar (${pend.length})`, sub: "Compras online esperando el comprobante", items: pend, open: pend.length > 0, empty: "No hay gift cards por confirmar." })}
      {group({ id: "gca", icon: "✅", title: `Activas (${act.length})`, sub: "Enviar, imprimir o descontar", items: act, open: act.length > 0, empty: "Todavía no hay gift cards activas." })}
      {group({ id: "gch", icon: "🗂️", title: `Historial (${old.length})`, sub: "Usadas, vencidas y anuladas", items: old, open: false, empty: "Vacío." })}
      {p.owner && <Config slug={p.slug} cfg={p.cfg} currency={p.currency} onSaved={() => (say("Guardado ✓"), refresh())} />}

      {det && (
        <Detail
          g={det}
          {...p}
          onClose={() => setDet(null)}
          onSet={setSt}
          onPrint={print}
          onUse={() => (setUse(det.code), setDet(null))}
          onExp={() => (setExp(det), setDet(null))}
          send={send}
        />
      )}
      {use !== null && (
        <UseSheet
          slug={p.slug}
          code={use}
          currency={p.currency}
          onClose={() => setUse(null)}
          onDone={(b) => {
            setUse(null);
            say(`Descontado ✓ Saldo: ${$(b)}`);
            refresh();
          }}
        />
      )}
      {exp && (
        <ExpSheet
          g={exp}
          slug={p.slug}
          onClose={() => setExp(null)}
          onDone={(d) => {
            setExp(null);
            say(d > 0 ? `Vence en ${d} días ✓` : "Sin vencimiento ✓");
            refresh();
          }}
        />
      )}
      {nw && <NewSheet {...p} onClose={() => setNw(false)} onPrint={print} send={send} onCreated={refresh} />}
      {printG && (
        <div className="gc-print pointer-events-none fixed -left-[10000px] top-0 w-[15.5cm]" aria-hidden>
          <GiftCardView g={printG} logo={p.logo} name={p.name} currency={p.currency} />
        </div>
      )}
      {toast && <p className="fixed inset-x-4 bottom-24 z-[90] mx-auto max-w-sm rounded-xl border border-[var(--gold-line)] bg-[#141210] px-4 py-3 text-center text-sm shadow-xl">{toast}</p>}
    </div>
  );
}

function Detail(
  p: Props & {
    g: GiftCard;
    onClose: () => void;
    onSet: (g: GiftCard, s: "activa" | "anulada") => void;
    onPrint: (g: Look) => void;
    onUse: () => void;
    onExp: () => void;
    send: (g: Look) => string;
  },
) {
  const g = p.g;
  const s = gcState(g);
  const $ = (n: number) => formatPrice(Number(n), p.currency);
  const L = look(g);
  const row = (l: string, v: React.ReactNode) =>
    v ? (
      <p className="flex justify-between gap-3 border-t border-[var(--hair)] pt-1.5 text-[13.5px]">
        <span className="muted">{l}</span>
        <b className="text-right">{v}</b>
      </p>
    ) : null;
  return (
    <Sheet onClose={p.onClose}>
      <h2 className="font-display text-2xl">🎁 Gift card {gcFmt(g.code)}</h2>
      <GiftCardView g={L} logo={p.logo} name={p.name} currency={p.currency} />
      <section className="space-y-1.5">
        {row("Estado", GCS[s][0])}
        {row("Regalo", g.kind === "servicio" && g.svc ? `Servicio: ${g.svc}` : "Monto")}
        {row("Valor", $(g.initial))}
        {row("Saldo", $(g.balance))}
        {row("Para", g.to_name)}
        {row("De", g.from_name)}
        {row(
          "WhatsApp de quien la compró",
          g.tel ? (
            <a className="underline" href={waLink(g.tel, "¡Hola! 💜")} target="_blank" rel="noopener">
              {g.tel}
            </a>
          ) : null,
        )}
        {row("Formato", g.fmt === "fisica" ? "🎀 Impresa" : "📲 Digital")}
        {row("Pago", g.pay === "studio" ? "Vendida en el local" : g.pay === "mp" ? "Mercado Pago" : "Transferencia")}
        {row("Cobrado", g.charge && Number(g.charge) !== Number(g.initial) ? $(g.charge) : null)}
        {row("Creada", gcFD(g.created_at))}
        {row("Vence", g.expires_at ? gcFD(g.expires_at) : s === "activa" ? "Sin vencimiento" : "Se define al activarla")}
      </section>
      {(g.uses ?? []).length > 0 && (
        <section className="space-y-1.5">
          <h3 className="font-head font-semibold">🧾 Usos</h3>
          {g.uses.map((u, i) => (
            <p key={i} className="flex justify-between gap-3 border-t border-[var(--hair)] pt-1.5 text-[13px]">
              <span className="muted">
                {gcFDT(u.at)}
                {u.no ? ` · reserva #${u.no}` : ""}
                {u.note ? ` · ${u.note}` : ""}
                {u.who ? ` · ${u.who}` : ""}
              </span>
              <b className="shrink-0">{Number(u.a) < 0 ? `+${$(-u.a)} devuelto` : Number(u.a) === 0 ? "" : `−${$(u.a)}`}</b>
            </p>
          ))}
        </section>
      )}
      <div className="flex flex-wrap gap-1.5">
        {s === "pendiente" && (
          <button type="button" className={C.ok} onClick={() => p.onSet(g, "activa")}>
            ✓ Pago recibido
          </button>
        )}
        {s === "activa" && (
          <>
            {g.tel && (
              <a className={C.ok} href={p.send(L)} target="_blank" rel="noopener">
                📲 Enviar
              </a>
            )}
            <button type="button" className={C.n} onClick={() => downloadGift(L, p.logo, p.name, p.currency)}>
              ⬇️ Descargar
            </button>
            <button type="button" className={C.n} onClick={() => p.onPrint(L)}>
              🖨️ Imprimir
            </button>
            <button type="button" className={C.w} onClick={p.onUse}>
              🎟️ Descontar
            </button>
          </>
        )}
        {["pendiente", "activa", "vencida"].includes(s) && (
          <button type="button" className={C.n} onClick={p.onExp}>
            📅 Vencimiento
          </button>
        )}
        {["pendiente", "activa"].includes(s) && (
          <button type="button" className={C.x} onClick={() => p.onSet(g, "anulada")}>
            Anular
          </button>
        )}
      </div>
      <button type="button" className="btn btn-outline" onClick={p.onClose}>
        Cerrar
      </button>
    </Sheet>
  );
}

function UseSheet({ slug, code, currency, onClose, onDone }: { slug: string; code: string; currency: string; onClose: () => void; onDone: (b: number) => void }) {
  const $ = (n: number) => formatPrice(Number(n), currency);
  const [c, setC] = useState(code ? gcFmt(code) : "");
  const [a, setA] = useState("");
  const [n, setN] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  async function check() {
    const k = gcClean(c);
    if (k.length < 6) return;
    const { createClient } = await import("@/lib/supabase/client");
    const { data } = await createClient().rpc("gc_view", { p_slug: slug, p_code: k });
    const g = data as { para: string; status: keyof typeof GCS; balance: number } | null;
    if (!g) return setInfo("Código no encontrado");
    setInfo(`🎁 ${g.para} · ${GCS[g.status][0]} · saldo ${$(g.balance)}`);
    if (!a && g.status === "activa") setA(String(Number(g.balance)));
  }
  async function go() {
    const amt = Math.round(Number(a) || 0);
    if (!c || !(amt > 0)) return setInfo("Completá el código y el importe.");
    setBusy(true);
    const r = await gcUseAction(slug, gcClean(c), amt, n.trim());
    setBusy(false);
    if (r.error)
      return setInfo(
        r.error.includes("SALDO")
          ? "No alcanza el saldo de la gift card."
          : r.error.includes("NO_ACTIVA")
            ? "Esa gift card no está activa."
            : r.error.includes("VENCIDA")
              ? "Esa gift card está vencida."
              : "No se pudo descontar.",
      );
    onDone(r.balance);
  }
  // Si viene con código, mostrar el saldo de una.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (code) check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Sheet onClose={onClose}>
      <h2 className="font-display text-2xl">🎟️ Usar una gift card</h2>
      <p className="muted text-[13.5px]">Cuando un cliente paga en el local con su gift card, descontá el importe acá.</p>
      <label className="block space-y-1 text-sm">
        <span className="muted">Código</span>
        <input className={`${inp} font-mono uppercase tracking-wider`} value={c} placeholder="XX-XXXX-XXXX" onChange={(e) => setC(e.target.value.toUpperCase())} onBlur={check} />
      </label>
      {info && <p className="text-[13.5px]">{info}</p>}
      <label className="block space-y-1 text-sm">
        <span className="muted">Importe a descontar</span>
        <input className={inp} type="number" inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="muted">Nota (opcional)</span>
        <input className={inp} value={n} maxLength={80} placeholder="Ej: Lifting 12/12" onChange={(e) => setN(e.target.value)} />
      </label>
      <button type="button" disabled={busy} className="btn btn-primary" onClick={go}>
        {busy ? "Descontando…" : "Descontar"}
      </button>
      <button type="button" className="btn btn-outline" onClick={onClose}>
        Cancelar
      </button>
    </Sheet>
  );
}

function ExpSheet({ g, slug, onClose, onDone }: { g: GiftCard; slug: string; onClose: () => void; onDone: (d: number) => void }) {
  const [d, setD] = useState("");
  // eslint-disable-next-line react-hooks/purity
  const left = g.expires_at ? Math.max(0, Math.ceil((Date.parse(g.expires_at) - Date.now()) / 864e5)) : 0;
  async function save(days: number) {
    const r = await gcExpiryAction(slug, g.id, days);
    if (r.error) return alert("No se pudo guardar.");
    onDone(days);
  }
  return (
    <Sheet onClose={onClose}>
      <h2 className="font-display text-2xl">📅 Vencimiento</h2>
      <p className="muted text-[13.5px]">Elegí cuántos días más se puede usar esta gift card desde hoy. Con 0 no vence nunca.</p>
      <p className="text-[13.5px]">
        Ahora: <b>{g.expires_at ? `vence el ${gcFD(g.expires_at)} (${left} días)` : "sin vencimiento"}</b>
      </p>
      <div className="grid grid-cols-3 gap-2">
        {[30, 60, 90, 180, 365].map((x) => (
          <button key={x} type="button" className="chip justify-center" onClick={() => save(x)}>
            {x} días
          </button>
        ))}
        <button type="button" className="chip justify-center !px-2 text-[12.5px]" onClick={() => save(0)}>
          Sin vencimiento
        </button>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="muted">Otra cantidad de días</span>
        <input className={inp} type="number" inputMode="numeric" min={0} placeholder="Ej: 45" value={d} onChange={(e) => setD(e.target.value)} />
      </label>
      <button type="button" className="btn btn-primary" onClick={() => save(Math.max(0, Math.round(Number(d) || 0)))}>
        Guardar
      </button>
      <button type="button" className="btn btn-outline" onClick={onClose}>
        Cancelar
      </button>
    </Sheet>
  );
}

function NewSheet(p: Props & { onClose: () => void; onPrint: (g: Look) => void; send: (g: Look) => string; onCreated: () => void }) {
  const $ = (n: number) => formatPrice(Number(n), p.currency);
  const [f, setF] = useState({ k: "monto" as "monto" | "servicio", a: "", item: "", para: "", de: "", msg: "", tel: "", fmt: "fisica" as "fisica" | "digital", d: String(p.cfg.dias ?? 0) });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<Look | null>(null);
  const svc = p.services.find((s) => s.id === f.item);

  async function go() {
    setErr("");
    const A = f.k === "servicio" ? (svc?.price ?? 0) : Math.round(Number(f.a) || 0);
    if (!(A > 0)) return setErr(f.k === "servicio" ? "Elegí el servicio." : "Poné el monto.");
    if (!f.para.trim() || !f.de.trim()) return setErr("Completá «Para» y «De».");
    setBusy(true);
    const r = await gcNewAction(p.slug, {
      kind: f.k,
      item: svc?.id ?? null,
      amount: A,
      de: f.de.trim(),
      para: f.para.trim(),
      msg: f.msg.trim(),
      tel: f.tel.trim(),
      fmt: f.fmt,
      days: Math.max(0, Math.round(Number(f.d) || 0)),
    });
    setBusy(false);
    if (r.error || !r.data) return setErr("No se pudo crear.");
    setMade({ code: r.data.code, kind: f.k, svc: svc?.name ?? "", amount: A, para: f.para.trim(), de: f.de.trim(), msg: f.msg.trim(), expires_at: r.data.expires_at, fmt: f.fmt, tel: f.tel.trim() });
    p.onCreated();
  }

  if (made)
    return (
      <Sheet onClose={p.onClose}>
        <h2 className="font-display text-2xl">✅ Gift card creada</h2>
        <p className="muted text-[13.5px]">Ya está activa.</p>
        <GiftCardView g={made} logo={p.logo} name={p.name} currency={p.currency} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-primary" onClick={() => downloadGift(made, p.logo, p.name, p.currency)}>
            ⬇️ Descargar
          </button>
          <button type="button" className="btn btn-outline" onClick={() => p.onPrint(made)}>
            🖨️ Imprimir
          </button>
        </div>
        {made.tel && (
          <a className="btn btn-outline" href={p.send(made)} target="_blank" rel="noopener">
            📲 Enviar por WhatsApp
          </a>
        )}
        <button type="button" className="btn btn-outline" onClick={p.onClose}>
          Listo
        </button>
      </Sheet>
    );

  const fld = (k: "para" | "de" | "msg" | "tel", l: string, max: number, type = "text") => (
    <label className="block space-y-1 text-sm">
      <span className="muted">{l}</span>
      <input className={inp} type={type} maxLength={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );
  return (
    <Sheet onClose={p.onClose}>
      <h2 className="font-display text-2xl">🎁 Crear gift card</h2>
      <p className="muted text-[13.5px]">Para una venta en el local ya cobrada. Queda activa al instante.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={`chip justify-center ${f.k === "monto" ? "on" : ""}`} onClick={() => setF({ ...f, k: "monto" })}>
          💰 Monto
        </button>
        {p.services.length > 0 && (
          <button type="button" className={`chip justify-center ${f.k === "servicio" ? "on" : ""}`} onClick={() => setF({ ...f, k: "servicio" })}>
            💅 Servicio
          </button>
        )}
      </div>
      {f.k === "monto" ? (
        <label className="block space-y-1 text-sm">
          <span className="muted">Monto</span>
          <input className={inp} type="number" inputMode="numeric" value={f.a} onChange={(e) => setF({ ...f, a: e.target.value })} />
        </label>
      ) : (
        <label className="block space-y-1 text-sm">
          <span className="muted">Servicio</span>
          <select className={inp} value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })}>
            <option value="">Elegí…</option>
            {p.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {$(s.price)}
              </option>
            ))}
          </select>
        </label>
      )}
      {fld("para", "Para *", 22)}
      {fld("de", "De *", 22)}
      {fld("msg", "Mensaje (opcional)", 60)}
      {fld("tel", "WhatsApp de quien la compra", 30, "tel")}
      <label className="block space-y-1 text-sm">
        <span className="muted">Vence a los (días) · 0 = no vence</span>
        <input className={inp} type="number" inputMode="numeric" value={f.d} onChange={(e) => setF({ ...f, d: e.target.value })} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="muted">Formato</span>
        <select className={inp} value={f.fmt} onChange={(e) => setF({ ...f, fmt: e.target.value as "fisica" | "digital" })}>
          <option value="fisica">🎀 Impresa</option>
          <option value="digital">📲 Digital</option>
        </select>
      </label>
      {err && <p className="text-sm text-red-400">{err}</p>}
      <button type="button" disabled={busy} className="btn btn-primary" onClick={go}>
        {busy ? "Creando…" : "Crear y activar"}
      </button>
      <button type="button" className="btn btn-outline" onClick={p.onClose}>
        Cancelar
      </button>
    </Sheet>
  );
}

function Config({ slug, cfg, currency, onSaved }: { slug: string; cfg: GiftCfg; currency: string; onSaved: () => void }) {
  const [c, setC] = useState(cfg);
  const [montos, setMontos] = useState((cfg.montos ?? []).join(", "));
  const [busy, setBusy] = useState(false);
  const sw = (k: "libre" | "svc" | "fis", l: string) => (
    <label className="flex items-center gap-2.5 text-[14px]">
      <input type="checkbox" className="h-5 w-5 accent-[var(--pk)]" checked={Boolean(c[k])} onChange={(e) => setC({ ...c, [k]: e.target.checked })} />
      {l}
    </label>
  );
  const nf = (k: "min" | "dias" | "fisCost", l: string) => (
    <label className="block space-y-1 text-sm">
      <span className="muted">{l}</span>
      <input className={inp} type="number" inputMode="numeric" min={0} value={c[k]} onChange={(e) => setC({ ...c, [k]: Number(e.target.value) || 0 })} />
    </label>
  );
  async function save() {
    setBusy(true);
    const r = await gcCfgAction(slug, {
      ...c,
      montos: montos
        .split(/[,;\s]+/)
        .map((x) => Number(x.replace(/\D/g, "")))
        .filter((x) => x > 0),
    });
    setBusy(false);
    if (r.error) return alert("No se pudo guardar.");
    onSaved();
  }
  return (
    <details className="card !rounded-xl px-3.5 py-3">
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <span className="text-xl">⚙️</span>
        <span>
          <b className="block">Configuración</b>
          <small className="muted text-[12.5px]">Montos, servicios, vencimiento e impresa</small>
        </span>
      </summary>
      <div className="mt-3 space-y-3">
        <label className="block space-y-1 text-sm">
          <span className="muted">Montos sugeridos (separados por coma)</span>
          <input className={inp} value={montos} placeholder="Ej: 15000, 25000, 40000" onChange={(e) => setMontos(e.target.value)} />
        </label>
        {sw("libre", "Permitir que elijan otro monto")}
        {c.libre && nf("min", `Monto mínimo (${formatPrice(Number(c.min) || 0, currency)})`)}
        {sw("svc", "Permitir regalar un servicio (toma el precio del servicio)")}
        {nf("dias", "Vencimiento de cada gift card nueva (días desde que se activa) · 0 = no vence")}
        <p className="muted text-[12.5px]">Además podés cambiar el vencimiento de cada gift card con «📅 Vence».</p>
        {sw("fis", "Ofrecer gift card impresa")}
        {c.fis && (
          <>
            {nf("fisCost", "Costo de la tarjeta impresa (se suma al regalo; la digital no tiene costo)")}
            <label className="block space-y-1 text-sm">
              <span className="muted">Texto para la impresa</span>
              <input className={inp} maxLength={120} value={c.fistxt} placeholder="Ej: La retirás en el local en un sobre de regalo." onChange={(e) => setC({ ...c, fistxt: e.target.value })} />
            </label>
          </>
        )}
        <button type="button" disabled={busy} className="btn btn-primary" onClick={save}>
          {busy ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </details>
  );
}
