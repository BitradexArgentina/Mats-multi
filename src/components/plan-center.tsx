import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AbonoPay } from "@/components/abono-pay";
import { AbonoTransfer } from "@/components/abono-transfer";
import { IconCheck } from "@/components/icons";
import { MatsWa } from "@/components/mats-wa";
import { gratisOffer, matsBank, matsOffer, planDefaults } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { nowMs } from "@/lib/slots";
import { SALE_GROUPS, planHas } from "@/lib/plan-sales";
import { createClient } from "@/lib/supabase/server";
import type { AbonoQuote, Business, ChangeQuote, PlanInfoDb } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;

const back = (slug: string, q = "") => `/${slug}/admin/cuenta${q}#plan`;

/** Durante la prueba (o antes de pagar) se elige el plan y después se paga. */
async function pickTier(slug: string, businessId: string, tier: string) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("abono_set_tier", { p_business: businessId, p_tier: tier });
  revalidatePath(`/${slug}/admin`, "layout");
  redirect(back(slug, error ? "?pe=1" : "?pk=1"));
}

/** Profesionales o cursos extra antes de tener un plan pago (se cobran junto con el plan). */
async function setAddon(slug: string, businessId: string, what: "pros" | "courses", n: number) {
  "use server";
  const supabase = await createClient();
  const v = Math.max(0, Math.min(30, n));
  const { error } =
    what === "pros"
      ? await supabase.rpc("abono_set_extra", { p_business: businessId, p_n: v })
      : await supabase.rpc("abono_set_courses", { p_business: businessId, p_n: v });
  revalidatePath(`/${slug}/admin`, "layout");
  redirect(back(slug, error ? "?pe=1" : ""));
}

/** Con el plan activo: subir (se paga la diferencia por los días que faltan), bajar (rige al renovar) o sumar adicionales. */
async function changePlan(slug: string, businessId: string, tier: string, extra: number, courses: number) {
  "use server";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("abono_change_req", { p_business: businessId, p_tier: tier, p_extra: Math.max(0, extra), p_courses: Math.max(0, courses) });
  revalidatePath(`/${slug}/admin`, "layout");
  redirect(back(slug, error ? "?pe=1" : `?pc=${data?.mode ?? "ok"}`));
}

const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" }) : "");

/**
 * «Tu plan»: el plan vigente y su estado, todos los planes con todo lo que incluye y contratación directa,
 * subir o bajar de plan con prorrateo, profesionales y cursos adicionales, y el pago (Mercado Pago o
 * transferencia con descuento). Todos los importes los calcula la base.
 */
export async function PlanCenter({ slug, biz, supabase, note }: { slug: string; biz: Business; supabase: Sb; note?: string }) {
  const gratis = biz.plan === "gratis";
  const [{ data: qRaw }, bank, offer, defs, g] = await Promise.all([supabase.rpc("abono_quote", { p_business: biz.id }), matsBank(), matsOffer(), planDefaults(), gratis ? gratisOffer() : null]);
  const q = (qRaw ?? null) as AbonoQuote | null;
  if (!q) return null;
  const meta = (q.plans ?? {}) as Record<string, PlanInfoDb>;
  const tier = q.tier ?? "pro";
  const cur = meta[tier] ?? {};
  const tpct = Number(q.tpct ?? offer.tpct ?? 0);
  const paidLive = q.plan === "pro" && Boolean(q.live);
  const unpaid = Boolean(q.bought) && q.plan === "free";
  const trial = q.plan === "free" && !q.bought;
  const left = q.until ? Math.ceil((new Date(q.until).getTime() - nowMs()) / 864e5) : null;
  const extra = Number(q.extra ?? 0);
  const courses = Number(q.courses ?? 0);
  const plans = Object.entries(meta)
    .filter(([, v]) => v?.label && Number(v.price) > 0)
    .sort((a, b) => (a[1].order ?? 9) - (b[1].order ?? 9));
  const has = (k: string, f: string) => planHas((defs as Record<string, readonly string[]>)[k] ?? [], f);
  const exFor = (k: string) => (meta[k]?.extra_off || !(Number(meta[k]?.pro_price) > 0) ? 0 : extra);
  const coFor = (k: string) => (has(k, "academia") ? courses : 0);
  // Con plan activo, cuánto cuesta pasarse a cada plan hoy (prorrateo por los días que faltan).
  const quotes: Record<string, ChangeQuote | null> = {};
  if (paidLive)
    await Promise.all(
      plans.map(async ([k]) => {
        if (k === tier) return;
        const { data } = await supabase.rpc("abono_change_quote", { p_business: biz.id, p_tier: k, p_extra: exFor(k), p_courses: coFor(k) });
        quotes[k] = (data ?? null) as ChangeQuote | null;
      }),
    );
  const addQuote = async (ex: number, co: number) => {
    if (!paidLive) return null;
    const { data } = await supabase.rpc("abono_change_quote", { p_business: biz.id, p_tier: tier, p_extra: ex, p_courses: co });
    return (data ?? null) as ChangeQuote | null;
  };
  const proPrice = Number(cur.pro_price ?? 0);
  const prosOn = proPrice > 0 && (!cur.extra_off || extra > 0);
  const coursePrice = Number(cur.course_price ?? 15000);
  const coursesOn = has(tier, "academia");
  const [qPro, qCourse] = await Promise.all([prosOn && !cur.extra_off ? addQuote(extra + 1, courses) : null, coursesOn ? addQuote(extra, courses + 1) : null]);
  const month = Number(q.month ?? 0);
  const year = q.year ? Number(q.year) : null;
  const tOff = (n: number) => (tpct > 0 ? Math.round((n * (100 - tpct)) / 100) : n);
  const chg = q.chg && Number(q.chg.amount) > 0 ? q.chg : null;
  const next = q.next ?? null;
  const pill = "rounded-full border px-2 py-0.5 text-[10.5px] font-semibold";

  // ---------- Estado del plan ----------
  const status = gratis
    ? { tone: "border-emerald-400/40", dot: "bg-emerald-400", text: q.pending ? "Pago en revisión: apenas lo aprobamos, subís de plan." : biz.status === "active" ? "Activo, sin vencimiento." : "En pausa. No se borró nada." }
    : unpaid
    ? q.pending
      ? { tone: "border-amber-300/45", dot: "bg-amber-300", text: "Pago en revisión: apenas lo aprobamos, tu plan queda activo." }
      : { tone: "border-amber-300/45", dot: "bg-amber-300", text: "Falta acreditar el pago para activar tu plan." }
    : trial
      ? { tone: "border-[var(--gold-line)]", dot: "bg-[var(--pk)]", text: left != null && left > 0 ? `Prueba gratis: te quedan ${left} ${left === 1 ? "día" : "días"}.` : "Terminó tu prueba gratis." }
      : paidLive
        ? { tone: "border-emerald-400/40", dot: "bg-emerald-400", text: q.until ? `Activo hasta el ${day(q.until)}${left != null ? ` (${left} ${left === 1 ? "día" : "días"})` : ""}.` : "Activo, sin vencimiento." }
        : { tone: "border-red-400/45", dot: "bg-red-400", text: "Tu plan venció. Renovalo para volver a abrir tu tienda." };

  const payBox = (
    <div className="space-y-2">
      {offer.mp && month > 0 && <AbonoPay slug={slug} label={`Pagar con Mercado Pago · ${formatPrice(month, "ARS")}/mes`} />}
      {offer.mp && year && <AbonoPay slug={slug} period="year" outline label={`Pagar 1 año · ${formatPrice(year, "ARS")}${q.months < 12 ? ` (${12 - q.months} meses gratis)` : ""}`} />}
      {month > 0 && <AbonoTransfer businessId={biz.id} bank={bank} month={month} year={year} months={q.months} wa={offer.wa} name={biz.name} slug={slug} tpct={tpct} />}
      {tpct > 0 && month > 0 && (
        <p className="muted text-center text-[12px]">
          Por transferencia pagás <b className="text-[var(--ink)]">{formatPrice(tOff(month), "ARS")}</b> por mes ({tpct}% menos). Con Mercado Pago se activa al instante; por transferencia, cuando aprobamos el comprobante.
        </p>
      )}
      {!offer.mp && <MatsWa outline label="Consultar por WhatsApp" text={`¡Hola Multi Mats! Soy de ${biz.name} (/${slug}). Quiero activar mi plan ${cur.label ?? ""}.`} />}
    </div>
  );

  return (
    <div className="space-y-4">
      {note === "pe" && <p className="rounded-xl border border-red-400/40 p-2.5 text-[13px] text-red-300">No se pudo hacer el cambio. Probá de nuevo o escribinos por WhatsApp.</p>}
      {note === "scheduled" && <p className="rounded-xl border border-[var(--gold-line)] p-2.5 text-[13px]">Listo: el cambio rige desde tu próxima renovación. Hasta entonces seguís con todo lo de tu plan actual.</p>}
      {note === "applied" && <p className="rounded-xl border border-emerald-400/40 p-2.5 text-[13px] text-emerald-300">Listo: el cambio ya está activo.</p>}
      {note === "pay" && <p className="rounded-xl border border-[var(--gold-line)] p-2.5 text-[13px]">Pagá la diferencia de abajo y el cambio se activa.</p>}

      {/* Plan vigente */}
      <div className={`space-y-2.5 rounded-2xl border bg-[var(--s1)] p-3.5 ${status.tone}`}>
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <small className="muted block text-[11px] uppercase tracking-[.14em]">{trial ? "Plan elegido" : unpaid ? "Plan contratado" : "Tu plan"}</small>
            <b className="block text-[19px] leading-tight">{gratis ? (g?.label ?? "Gratis") : (cur.label ?? "Multi Mats")}</b>
          </span>
          <span className="shrink-0 text-right leading-tight">
            <b className="price block text-[22px]">{gratis ? "$0" : formatPrice(Number(q.now ?? month), "ARS")}</b>
            <small className="muted text-[11.5px]">por mes</small>
          </span>
        </div>
        <p className="flex items-center gap-2 text-[13px]">
          <i className={`h-2 w-2 shrink-0 rounded-full ${status.dot}`} aria-hidden="true" />
          {status.text}
        </p>
        {gratis ? (
          <p className="muted text-[12.5px]">
            {[g && `${g.pros} profesional${g.pros === 1 ? "" : "es"}`, g && g.max_turnos > 0 && `hasta ${g.max_turnos} turnos por mes`, g && g.max_items > 0 && `hasta ${g.max_items} servicios y productos`].filter(Boolean).join(" · ")}
          </p>
        ) : (
        <p className="muted text-[12.5px]">
          {Number(q.pros ?? 1) + extra} profesional{Number(q.pros ?? 1) + extra === 1 ? "" : "es"}
          {coursesOn && q.max_courses != null ? ` · hasta ${q.max_courses} cursos` : ""}
          {extra ? ` · ${extra} profesional${extra === 1 ? "" : "es"} extra` : ""}
          {courses ? ` · ${courses} curso${courses === 1 ? "" : "s"} extra` : ""}
        </p>
        )}
        {next && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--hair)] p-2.5 text-[12.5px]">
            <span>
              Desde el {day(q.until)} pasás a <b>{meta[next.tier ?? tier]?.label ?? next.tier}</b> ({formatPrice(month, "ARS")}/mes).
            </span>
            <form action={changePlan.bind(null, slug, biz.id, tier, extra, courses)}>
              <button className={`${pill} shrink-0 border-[var(--gold-line)] text-[var(--pk)]`}>Cancelar cambio</button>
            </form>
          </div>
        )}
      </div>

      {/* Cambio esperando el pago de la diferencia */}
      {chg && (
        <div className="space-y-2 rounded-2xl border border-[var(--gold-line)] p-3.5">
          <b className="block text-[14.5px]">
            Cambio a {meta[chg.tier ?? tier]?.label ?? chg.tier}
            {chg.extra ? ` · ${Number(meta[chg.tier ?? tier]?.pros ?? 1) + Number(chg.extra)} profesionales` : ""}
            {chg.courses ? ` · ${chg.courses} cursos extra` : ""}
          </b>
          <p className="muted text-[12.5px]">
            Pagás solo la diferencia por los días que faltan hasta el {day(q.until)}: <b className="text-[var(--ink)]">{formatPrice(Number(chg.amount), "ARS")}</b>. Tu vencimiento no cambia y se activa apenas se acredita.
          </p>
          {q.pending === "cambio" ? (
            <p className="text-[13px]">⏳ Recibimos tu comprobante. Apenas lo aprobamos, el cambio queda activo.</p>
          ) : (
            <>
              {offer.mp && <AbonoPay slug={slug} action="cambio" label={`Pagar ${formatPrice(Number(chg.amount), "ARS")} con Mercado Pago`} />}
              <AbonoTransfer businessId={biz.id} bank={bank} month={Number(chg.amount)} year={null} months={q.months} wa={offer.wa} name={biz.name} slug={slug} tpct={tpct} change />
              <form action={changePlan.bind(null, slug, biz.id, tier, extra, courses)} className="text-center">
                <button className="muted text-[12.5px] underline">Dejar como estaba</button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Pagar el plan */}
      {gratis && !q.pending && (
        <p className="text-[13.5px]">
          Para sumar turnos y funciones, elegí un plan de la lista. Ahora está elegido <b>{cur.label}</b>:
        </p>
      )}
      {!paidLive && !chg && ((unpaid || gratis) && q.pending ? null : payBox)}

      {/* Adicionales */}
      {(prosOn || coursesOn) && (
        <div className="space-y-2">
          <h3 className="eyebrow">{gratis ? `Adicionales del plan ${cur.label ?? ""}` : "Adicionales"}</h3>
          {prosOn && (
            <Addon
              title={`${Number(q.pros ?? 1) + extra} profesionales`}
              sub={`${q.pros ?? 1} incluidos${extra ? ` + ${extra} extra` : ""} · cada extra ${formatPrice(proPrice, "ARS")}/mes`}
              hint={paidLive && qPro && qPro.now > 0 ? `Sumar uno hoy: ${formatPrice(qPro.now, "ARS")} (por los ${qPro.days} días que faltan)` : ""}
              minus={paidLive ? changePlan.bind(null, slug, biz.id, tier, extra - 1, courses) : setAddon.bind(null, slug, biz.id, "pros", extra - 1)}
              plus={cur.extra_off ? null : paidLive ? changePlan.bind(null, slug, biz.id, tier, extra + 1, courses) : setAddon.bind(null, slug, biz.id, "pros", extra + 1)}
              canMinus={extra > 0}
            />
          )}
          {coursesOn && (
            <Addon
              title={`${q.max_courses ?? "Sin límite de"} cursos`}
              sub={`${Number(cur.courses ?? 0)} incluidos${courses ? ` + ${courses} extra` : ""} · cada curso extra ${formatPrice(coursePrice, "ARS")}/mes`}
              hint={paidLive && qCourse && qCourse.now > 0 ? `Sumar uno hoy: ${formatPrice(qCourse.now, "ARS")} (por los ${qCourse.days} días que faltan)` : ""}
              minus={paidLive ? changePlan.bind(null, slug, biz.id, tier, extra, courses - 1) : setAddon.bind(null, slug, biz.id, "courses", courses - 1)}
              plus={paidLive ? changePlan.bind(null, slug, biz.id, tier, extra, courses + 1) : setAddon.bind(null, slug, biz.id, "courses", courses + 1)}
              canMinus={courses > 0}
            />
          )}
          {paidLive && <p className="muted text-[11.5px]">Sumar se paga hoy solo por los días que faltan. Quitar rige desde la próxima renovación.</p>}
        </div>
      )}

      {/* Todos los planes */}
      <div className="space-y-2">
        <h3 className="eyebrow">Todos los planes</h3>
        {plans.map(([k, v]) => {
          const on = k === tier;
          const cq = quotes[k];
          const up = Number(v.price) > Number(cur.price ?? 0);
          const feats = SALE_GROUPS.map((g) => ({ title: g.title, items: g.keys.filter(([f]) => has(k, f)).map(([, t]) => t) })).filter((g) => g.items.length);
          return (
            <div key={k} className={`space-y-2 rounded-2xl border p-3.5 ${on ? "border-[var(--pk)] bg-[var(--s1)]" : "border-[var(--hair)]"}`}>
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <b className="block text-[15.5px]">
                    {v.label}
                    {on && <span className={`${pill} ml-1.5 align-middle border-[var(--pk)] text-[var(--pk)]`}>{gratis ? "Elegido" : "Tu plan"}</span>}
                  </b>
                  <small className="muted block text-[12.5px] leading-snug">{v.hint}</small>
                </span>
                <span className="shrink-0 text-right leading-tight">
                  <b className="brand block text-[17px]">{formatPrice(Number(v.price), "ARS")}</b>
                  <small className="muted text-[11px]">por mes</small>
                </span>
              </div>
              <p className="muted text-[12px]">
                {v.pros ?? 1} profesional{Number(v.pros ?? 1) === 1 ? "" : "es"}
                {Number(v.max_items) > 0 ? ` · hasta ${v.max_items} servicios y productos` : " · servicios y productos sin límite"}
                {Number(v.max_turnos) > 0 ? ` · hasta ${v.max_turnos} turnos por mes` : ""}
                {has(k, "academia") ? ` · ${v.courses ?? 0} cursos` : ""}
                {Number(v.pro_price) > 0 && !v.extra_off ? ` · profesional extra ${formatPrice(Number(v.pro_price), "ARS")}` : ""}
              </p>
              <details className="group">
                <summary className="cursor-pointer list-none text-[12.5px] font-semibold text-[var(--pk)]">
                  <span className="group-open:hidden">Ver todo lo que incluye</span>
                  <span className="hidden group-open:inline">Ocultar</span>
                </summary>
                <div className="mt-2 space-y-2">
                  {(v.bullets ?? []).length > 0 && (
                    <ul className="space-y-1 text-[12.5px]">
                      {(v.bullets ?? []).map((t) => (
                        <li key={t} className="flex gap-1.5">
                          <span className="mt-0.5 text-[var(--pk)]">
                            <IconCheck size={12} />
                          </span>
                          {t}
                        </li>
                      ))}
                    </ul>
                  )}
                  {feats.map((g) => (
                    <div key={g.title}>
                      <small className="muted block text-[10.5px] uppercase tracking-[.12em]">{g.title}</small>
                      <ul className="grid gap-0.5 text-[12.5px] sm:grid-cols-2">
                        {g.items.map((t) => (
                          <li key={t} className="flex gap-1.5">
                            <span className="mt-0.5 text-[var(--pk)]">
                              <IconCheck size={12} />
                            </span>
                            {t}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
              {!on &&
                (paidLive ? (
                  <form action={changePlan.bind(null, slug, biz.id, k, exFor(k), coFor(k))}>
                    <button className={`btn ${up ? "btn-primary" : "btn-outline"} !min-h-11 w-full text-[14px]`}>
                      {up
                        ? cq && cq.now > 0
                          ? `Subir a ${v.label} · pagás hoy ${formatPrice(cq.now, "ARS")}`
                          : `Subir a ${v.label}`
                        : `Bajar a ${v.label} desde el ${day(q.until)}`}
                    </button>
                    {up && cq && cq.now > 0 && (
                      <small className="muted mt-1 block text-center text-[11.5px]">
                        Es la diferencia por los {cq.days} días que faltan. Tu vencimiento no cambia; después pagás {formatPrice(cq.new, "ARS")}/mes{tpct > 0 ? ` (por transferencia, ${tpct}% menos)` : ""}.
                      </small>
                    )}
                  </form>
                ) : (unpaid || gratis) && q.pending ? null : (
                  <form action={pickTier.bind(null, slug, biz.id, k)}>
                    <button className="btn btn-outline !min-h-11 w-full text-[14px]">Elegir {v.label} y pagar</button>
                  </form>
                ))}
            </div>
          );
        })}
      </div>
      <MatsWa outline label="¿Dudas? Escribinos por WhatsApp" text={`¡Hola Multi Mats! Soy de ${biz.name} (/${slug}). Tengo una consulta sobre mi plan.`} />
    </div>
  );
}

function Addon({ title, sub, hint, minus, plus, canMinus }: { title: string; sub: string; hint: string; minus: () => Promise<void>; plus: (() => Promise<void>) | null; canMinus: boolean }) {
  return (
    <div className="space-y-1.5 rounded-xl border border-[var(--hair)] p-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <b className="block">{title}</b>
          <small className="muted block text-[12px]">{sub}</small>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <form action={minus}>
            <button disabled={!canMinus} aria-label="Quitar" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] text-lg disabled:opacity-30">
              −
            </button>
          </form>
          {plus && (
            <form action={plus}>
              <button aria-label="Sumar" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--pk)] text-lg text-[var(--pk)]">
                +
              </button>
            </form>
          )}
        </span>
      </div>
      {hint && <small className="block text-[12px] text-[var(--pk)]">{hint}</small>}
    </div>
  );
}
