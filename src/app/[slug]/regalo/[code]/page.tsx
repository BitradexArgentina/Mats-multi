import Link from "@/components/link";
import { Suspense } from "react";
import { GiftCardView } from "@/components/gift-card";
import { getBusiness, storeOg } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { GCS, gcFD, gcFDT, gcFmt, type GcView } from "@/lib/giftcard";
import { createPublicClient } from "@/lib/supabase/public";
import { GiftKit, GiftUseBtn, GiftShare } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[slug]/regalo/[code]">) {
  const { slug } = await params;
  try {
    const biz = await getBusiness(slug);
    return { ...storeOg(biz, `Una gift card de ${biz.name} para vos`, "Alguien especial te hizo un regalo. Abrila y reservá tu turno."), robots: { index: false } };
  } catch {
    return { title: "Gift card" };
  }
}

export default function Page({ params }: PageProps<"/[slug]/regalo/[code]">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando…</p>}>
      <View params={params} />
    </Suspense>
  );
}

async function View({ params }: Pick<PageProps<"/[slug]/regalo/[code]">, "params">) {
  const { slug, code } = await params;
  const biz = await getBusiness(slug);
  const { data } = await createPublicClient().rpc("gc_view", { p_slug: slug, p_code: decodeURIComponent(code) });
  const g = data as GcView | null;
  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  if (!g)
    return (
      <section className="space-y-4 py-6">
        <h1 className="title-grad text-[28px]">Gift card</h1>
        <p className="card p-4 text-sm">No encontramos esa gift card. Revisá el link.</p>
        <Link href={`/${slug}/regalo/saldo`} className="btn btn-primary">
          🔎 Consultar otro código
        </Link>
        <Link href={`/${slug}`} className="btn btn-outline">
          Ver la página del local
        </Link>
      </section>
    );
  const s = g.status;
  const ok = s === "activa";
  const gift = g.kind === "servicio" && g.svc;
  const steps = gift
    ? ["Tocá «Reservar mi turno» y elegí día y horario.", "La gift card ya queda cargada: tu servicio está pago.", "También la podés usar en el local."]
    : [
        "Tocá «Reservar mi turno» y elegí tu servicio y horario.",
        "Al pagar, la gift card ya queda cargada y se descuenta.",
        "Si no alcanza, pagás solo la diferencia. También la podés usar en el local.",
      ];
  const uses = (g.uses ?? []).filter((u) => Number(u.a) !== 0);
  const pill = GCS[s];
  return (
    <section className="space-y-4 py-4">
      <h1 className="title-grad text-[28px] leading-tight">{ok ? "¡Te regalaron una gift card! 🎁" : "Gift card"}</h1>
      <GiftCardView g={g} logo={biz.brand.logo} name={biz.name} currency={biz.currency} />
      {ok ? (
        <div className="flex flex-wrap gap-2 text-[13.5px]">
          <span className="chip">{gift ? `🎁 Tu regalo: ${g.svc}` : `💰 Saldo: ${$(g.balance)}`}</span>
          {g.expires_at && <span className="chip">📅 Vence el {gcFD(g.expires_at)}</span>}
        </div>
      ) : (
        <span className={`inline-block rounded-full border px-3 py-1 text-[13px] font-semibold ${pill[1] === "w" ? "border-amber-400/50 text-amber-200" : "border-[var(--hair2)] text-[var(--soft)]"}`}>
          {pill[0]}
        </span>
      )}
      {ok && (
        <GiftKit
          socials={{ ig: biz.contact?.instagram, fb: biz.contact?.facebook, tk: biz.contact?.tiktok }}
          g={{
            biz: biz.name,
            logo: biz.brand.logo,
            para: g.para || "",
            de: g.de || "",
            msg: g.msg || "",
            label: gift ? "SERVICIO" : "MONTO",
            value: gift ? String(g.svc) : $(g.amount),
            code: gcFmt(g.code),
            exp: g.expires_at ? `Vence el ${gcFD(g.expires_at)}` : "Válida al activarse",
          }}
        />
      )}
      {s === "pendiente" && <p className="card p-3.5 text-[14px]">⏳ Esta gift card se activa cuando el local confirma el pago.</p>}
      {ok && (
        <>
          <section className="card space-y-2 !rounded-xl px-3.5 py-3">
            <h2 className="font-head text-[15px] font-semibold">¿Cómo la uso?</h2>
            {steps.map((t, i) => (
              <p key={i} className="flex items-start gap-2.5 text-[14px]">
                <span className="icn h-6 w-6 shrink-0 text-[12px] font-bold">{i + 1}</span>
                {t}
              </p>
            ))}
            <p className="muted pt-1 text-[12.5px]">
              Código: <b className="font-mono tracking-wider text-[var(--pk)]">{gcFmt(g.code)}</b>
            </p>
          </section>
          <GiftUseBtn slug={slug} code={g.code} item={gift ? g.item : null} />
        </>
      )}
      {uses.length > 0 && (
        <section className="card space-y-1.5 !rounded-xl px-3.5 py-3">
          <h2 className="font-head text-[15px] font-semibold">🧾 Movimientos</h2>
          {uses.map((u, i) => (
            <p key={i} className="flex items-center justify-between gap-3 border-t border-[var(--hair)] pt-1.5 text-[13px]">
              <span className="muted min-w-0">
                {gcFDT(u.at)} · {u.who}
                {u.note ? ` · ${u.note}` : ""}
              </span>
              <b className="shrink-0">{Number(u.a) < 0 ? `+${$(-u.a)} devuelto` : `−${$(u.a)}`}</b>
            </p>
          ))}
        </section>
      )}
      <GiftShare name={biz.name} code={g.code} />
      <Link href={`/${slug}`} className="btn btn-outline">
        Ver la página del local
      </Link>
    </section>
  );
}
