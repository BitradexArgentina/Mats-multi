import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { brandColor, storeOg, withDemoBrand } from "@/lib/business";
import { nowMs } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";
import { storeText } from "@/lib/texts";
import type { BookingConfig, Brand, Contact, StaffHours } from "@/types/db";
import { TuTurno, type SelfCfg } from "./tu-turno";
import { ConfirmVisit } from "./confirm-visit";
import { ReviewForm } from "./review-form";
import { GoogleReview } from "@/components/google-review";

export async function generateMetadata({ params }: PageProps<"/pedido/[token]/turno/[id]">) {
  const { token } = await params;
  try {
    const { data } = await (await createClient()).rpc("order_view", { p_token: token });
    const b = (data as unknown as V | null)?.business;
    if (!b) return { title: "Tu turno", robots: { index: false } };
    return { ...storeOg(b, `Tu turno en ${b.name}`, "Tu tarjeta con el turno confirmado. Gracias por elegirnos."), robots: { index: false } };
  } catch {
    return { title: "Tu turno", robots: { index: false } };
  }
}

type V = {
  cn?: string | null;
  business: { slug: string; name: string; contact: Contact; brand: Brand; payments: Record<string, unknown>; tz: string; booking: BookingConfig; self: SelfCfg };
  bookings: { id: string; service: string; s: string; e: string; status: string; staff: string | null; pro: string | null; moves: number; ok?: boolean; mf?: string | null }[];
};

export default function Page({ params, searchParams }: PageProps<"/pedido/[token]/turno/[id]">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm opacity-60">Abriendo tu turno…</p>}>
      <Turno params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Turno({ params, searchParams }: Pick<PageProps<"/pedido/[token]/turno/[id]">, "params" | "searchParams">) {
  const { token, id } = await params;
  const sp = await searchParams;
  const auto = sp.ok === "1";
  const pre = Math.max(0, Math.min(5, Number(sp.s) || 0));
  const supabase = await createClient();
  const { data } = await supabase.rpc("order_view", { p_token: token });
  if (!data) notFound();
  const o = data as unknown as V;
  const k = o.bookings.find((x) => x.id === id);
  if (!k) notFound();
  const b = o.business;
  const logo = withDemoBrand(b.slug, b.brand ?? {}).logo;
  const hours = k.staff ? ((await supabase.from("staff").select("hours").eq("id", k.staff).maybeSingle()).data?.hours as StaffHours | null) : null;
  const past = ["reservado", "completado"].includes(k.status) && Date.parse(k.s) <= nowMs();
  const mine = past ? (await supabase.from("reviews").select("rating").eq("booking_id", id).maybeSingle()).data : null;
  const s = b.self ?? { on: false, h: 24, mv: true, cx: true, mx: 1, txt: "" };

  return (
    <div
      className={`store flex min-h-full flex-1 justify-center px-4 pb-16 ${b.brand.theme === "light" ? "light" : ""}`}
      style={{ "--brand": brandColor(b.brand.primary) } as React.CSSProperties}
    >
      <section className="w-full max-w-md space-y-2 pt-5">
        <div className="flex justify-center">
          {logo ? <BrandLogo src={logo} alt={b.name} className="h-[84px] w-auto max-w-[70vw]" /> : <span className="font-display text-2xl">{b.name}</span>}
        </div>
        {["pendiente", "reservado"].includes(k.status) && Date.parse(k.s) > nowMs() && <ConfirmVisit token={token} id={id} auto={auto} bizName={b.name} done={!!k.ok} />}
        {past && <ReviewForm token={token} id={id} bizName={b.name} service={k.service} start={pre} done={Number(mine?.rating ?? 0)} />}
        {past && <GoogleReview url={b.contact?.google} />}
        <TuTurno
          token={token}
          slug={b.slug}
          bizName={b.name}
          tz={b.tz}
          address={b.contact.address}
          whatsapp={b.contact.whatsapp}
          config={b.booking ?? {}}
          self={{ on: !!s.on, h: Number(s.h) || 24, mv: s.mv !== false, cx: s.cx !== false, mx: Number(s.mx ?? 1), txt: String(s.txt ?? "") }}
          booking={{ ...k, moves: k.moves ?? 0 }}
          hours={hours}
          now={nowMs()}
          card={{
            biz: b.name,
            logo,
            name: o.cn ?? "",
            service: k.service,
            phrase: storeText(b as never, "tc_phrase", true),
            tag: storeText(b as never, "tc_tag", true),
          }}
          socials={{ ig: b.contact?.instagram, fb: b.contact?.facebook, tk: b.contact?.tiktok }}
        />
        {!past && <GoogleReview url={b.contact?.google} className="mt-3" />}
      </section>
    </div>
  );
}
