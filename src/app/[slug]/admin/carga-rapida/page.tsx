import { Suspense } from "react";
import Link from "next/link";
import Loading from "@/app/[slug]/admin/loading";
import { NoAccess } from "@/components/form";
import { PricePhoto } from "@/components/price-photo";
import { BrandWriter } from "@/components/brand-writer";
import { RulesWizard } from "@/components/rules-wizard";
import { requireMember } from "@/lib/admin";
import { betaOn } from "@/lib/beta";
import { hasFeature } from "@/lib/features";
import { photoOn } from "@/lib/price-photo";
import { RUBROS } from "@/lib/rubros";
import { wizardPending } from "@/lib/setup";

/**
 * «Carga rápida»: todo el armado con IA en UNA pantalla (etapa 5). Cada parte guarda sola y queda tildada,
 * así el dueño puede hacerla de corrido o volver después. En prueba: solo tiendas BETA.
 */
export default function Page({ params }: PageProps<"/[slug]/admin/carga-rapida">) {
  return (
    <Suspense fallback={<Loading />}>
      <Body params={params} />
    </Suspense>
  );
}

function Part({ n, done, t, hint, children }: { n: number; done: boolean; t: string; hint: string; children: React.ReactNode }) {
  return (
    <section className={`card space-y-3 p-3.5 ${done ? "border-emerald-400/35" : ""}`}>
      <div className="flex items-start gap-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] font-bold ${done ? "bg-emerald-500/20 text-emerald-300" : "[background:var(--metal)] text-black"}`}>{done ? "✓" : n}</span>
        <div className="min-w-0">
          <b className="block text-[16px] leading-tight">{t}</b>
          <p className="muted text-[12.5px] leading-snug">{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

async function Body({ params }: Pick<PageProps<"/[slug]/admin/carga-rapida">, "params">) {
  const { slug } = await params;
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  if (!betaOn(slug))
    return (
      <section className="card p-4 text-sm">
        Esta función todavía no está disponible para tu tienda.{" "}
        <Link href={`/${slug}/admin`} className="brand underline">
          Volver
        </Link>
      </section>
    );
  const turnero = hasFeature(biz, "turnero");
  const academia = hasFeature(biz, "academia");
  const [{ count: nItems }, cfg] = await Promise.all([
    turnero ? supabase.from("items").select("id", { count: "exact", head: true }).eq("business_id", biz.id).eq("active", true) : Promise.resolve({ count: 0 }),
    academia ? supabase.from("academia_cfg").select("val").eq("business_id", biz.id).eq("key", "state").maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const aca = (cfg.data?.val ?? {}) as { site?: unknown; courses?: { src?: string }[] };
  const b = biz.brand ?? {};
  const own = (u?: string) => !!u && !u.startsWith("/brand/");
  const wz = b.wz ?? {};
  const pay = biz.payments ?? {};
  const parts = {
    biz: !!b.wz?.rubro && !!biz.contact?.whatsapp,
    team: (wz.s ?? 0) >= 6,
    pay: !!(pay.alias || pay.cbu || pay.mp || pay.mpauto),
    svc: (nItems ?? 0) > 0,
    look: own(b.logo) && own(b.cover),
    texts: !!(b.headline || b.welcome || b.texts?.tc_phrase),
    rules: !!biz.booking?.policy?.trim(),
    aca: !!aca.site,
    courses: (aca.courses ?? []).some((c) => !c.src),
  };
  const list = [parts.biz, turnero && parts.svc, parts.look, parts.texts, turnero && parts.team, turnero && parts.rules, parts.pay, academia && parts.aca, academia && parts.courses];
  const total = [true, turnero, true, true, turnero, turnero, true, academia, academia].filter(Boolean).length;
  const ok = list.filter(Boolean).length;
  let n = 0;
  return (
    <section className="mx-auto max-w-2xl space-y-3">
      <h1 className="title-grad text-[30px] leading-none">Carga rápida</h1>
      <p className="muted text-[13px]">Todo tu armado en una sola pantalla, con ayuda de la IA. Cada parte se guarda sola: podés hacerlas de corrido o volver cuando quieras.</p>
      <div className="card space-y-1.5 p-3">
        <div className="flex items-center justify-between text-[13px]">
          <b>
            {ok} de {total} listos
          </b>
          <a href={`/${slug}`} target="_blank" rel="noopener" className="brand text-[12.5px] underline-offset-4 hover:underline">
            👀 Ver mi tienda
          </a>
        </div>
        <div className="flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <i key={i} className={`h-1.5 flex-1 rounded-full ${i < ok ? "bg-emerald-400" : "bg-[var(--hair)]"}`} />
          ))}
        </div>
      </div>

      <Part n={++n} done={parts.biz} t="Tu negocio" hint="A qué te dedicás, el nombre y tu WhatsApp. Es lo único obligatorio para abrir.">
        <Link href={`/${slug}/admin/empezar?p=1`} className={`btn ${parts.biz ? "btn-outline" : "btn-primary"} !min-h-11 w-full`}>
          {parts.biz ? "Cambiar mis datos" : "Empezar por acá →"}
        </Link>
      </Part>

      {turnero && (
        <Part n={++n} done={parts.svc} t="Tus servicios" hint={parts.svc ? `Ya tenés ${nItems} cargados. Podés sumar más con otra foto.` : "Sacale una foto a tu lista de precios: armamos cada servicio con su ficha, duración y categoría."}>
          {photoOn(slug) ? <PricePhoto business={biz.id} photos={hasFeature(biz, "fotos")} maxPhotos={biz.max_photos} rubro={b.wz?.rubro ?? ""} /> : null}
          <Link href={wizardPending(biz) ? `/${slug}/admin/empezar?p=5` : `/${slug}/admin/catalogo`} className="chip !h-9 w-full justify-center text-[13px]">
            Ver y editar mis servicios
          </Link>
        </Part>
      )}

      <Part n={++n} done={parts.look} t="Logo, banner y colores" hint="Subí tu logo (o elegí uno armado con tu nombre) y el banner. Los colores salen de tu logo.">
        <Link href={`/${slug}/admin/empezar?p=3`} className="btn btn-outline !min-h-11 w-full">
          {parts.look ? "Cambiar logo y banner" : "🎨 Armar logo, banner y colores"}
        </Link>
      </Part>

      <Part n={++n} done={parts.texts} t="Textos de tu marca" hint="La frase de portada, la bienvenida, la tarjeta del turno y «Sobre nosotros», escritos con lo que nos contás.">
        <BrandWriter
          slug={slug}
          business={biz.id}
          name={biz.name}
          rubro={RUBROS.find((r) => r.slug === b.wz?.rubro)?.label ?? ""}
          current={{ headline: b.headline, welcome: b.welcome, wkpro: b.wkpro, about: b.studio?.about, ...b.texts }}
          reload
        />
      </Part>

      {turnero && (
        <Part n={++n} done={parts.team} t="Quiénes atienden y cuándo" hint="El nombre de cada profesional y tus días y horarios.">
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/${slug}/admin/empezar?p=4`} className="btn btn-outline !min-h-11">
              👥 Equipo
            </Link>
            <Link href={`/${slug}/admin/empezar?p=6`} className="btn btn-outline !min-h-11">
              🕒 Horarios
            </Link>
          </div>
        </Part>
      )}

      {turnero && (
        <Part n={++n} done={parts.rules} t="Reglas de tus turnos" hint="Seña, cambios, tolerancia y más, tocando opciones o escribiendo con tus palabras.">
          <RulesWizard
            slug={slug}
            ctx={{ name: biz.name, address: biz.contact?.address, days: biz.booking?.days, transfer: !!biz.payments?.transfer, mp: !!(biz.payments?.mp || biz.payments?.mpauto) }}
            start={{ ...(typeof biz.booking?.dep === "number" ? { dep: biz.booking.dep } : {}), ...(biz.booking?.change_hours ? { hours: biz.booking.change_hours } : {}), ...(biz.booking?.self ? { self: !!biz.booking.self.on } : {}) }}
            current={{ policy: biz.booking?.policy ?? "", policies: b.studio?.policies ?? "", faq: b.studio?.faq ?? [], studio: hasFeature(biz, "studio") }}
          />
        </Part>
      )}

      <Part n={++n} done={parts.pay} t="Cómo te pagan" hint="Tu alias o CBU para la seña (y Mercado Pago si querés). Solo vos ves y cambiás estos datos.">
        <Link href={`/${slug}/admin/empezar?p=7`} className="btn btn-outline !min-h-11 w-full">
          {parts.pay ? "✓ Configurado · cambiar" : "💳 Cargar cómo me pagan"}
        </Link>
      </Part>

      {academia && (
        <Part n={++n} done={parts.aca} t="Tu academia" hint="Portada, reglas y banner de tu web académica, en minutos.">
          <Link href={`/${slug}/admin/academia-rapida`} className="btn btn-outline !min-h-11 w-full">
            {parts.aca ? "Cambiar mi academia" : "⚡ Armar mi academia"}
          </Link>
        </Part>
      )}
      {academia && (
        <Part n={++n} done={parts.courses} t="Tus cursos" hint="Subí el programa de cada curso y lo armamos completo: temario, para quién es y preguntas frecuentes.">
          <Link href={`/${slug}/admin/academia-programa`} className="btn btn-outline !min-h-11 w-full">
            🎓 Sumar un curso desde su programa
          </Link>
        </Part>
      )}

      {wizardPending(biz) && (
        <Link href={`/${slug}/admin/empezar?p=8`} className={`btn ${parts.biz ? "btn-primary" : "btn-outline pointer-events-none opacity-50"} !min-h-12 w-full`}>
          {parts.biz ? "✓ Terminar y abrir mi tienda →" : "Completá «Tu negocio» para poder abrir"}
        </Link>
      )}
    </section>
  );
}
