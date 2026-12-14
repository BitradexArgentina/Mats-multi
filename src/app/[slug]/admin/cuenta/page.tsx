import Link from "next/link";
import { MusicEditor } from "../music-player";
import { musicList } from "@/lib/music";
import { headers } from "next/headers";
import { Suspense } from "react";
import { PlanOffer } from "@/components/plan-offer";
import { matsOffer } from "@/lib/business";
import { daysLeft, isLive, planKey, planLabel, type PlanMeta } from "@/lib/features";
import { Save } from "@/components/form";
import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { PERMS } from "@/lib/perms";
import { newCalKey, removeMember, saveMusic, setMemberPerms } from "./actions";
import { PasswordForm } from "./password-form";
import { TeamForm } from "./team-form";

export const metadata = { title: "Mi cuenta" };

export default function Page({ params }: PageProps<"/[slug]/admin/cuenta">) {
  return (
    <section className="max-w-xl space-y-6">
      <h1 className="title-grad text-3xl">Mi cuenta</h1>
      <div className="space-y-2">
        <p className="muted text-sm">Cambiá la contraseña con la que entrás al panel.</p>
        <PasswordForm />
      </div>
      <Suspense>
        <Extras params={params} />
      </Suspense>
    </section>
  );
}

async function Extras({ params }: Pick<PageProps<"/[slug]/admin/cuenta">, "params">) {
  const { slug } = await params;
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return null;
  const team = hasFeature(biz, "invitados");
  const { data } = team ? await supabase.rpc("team_list", { p_business: biz.id }) : { data: [] };
  const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  const chip = "rounded-full border px-3 py-1 text-[12.5px] font-semibold";
  const offer = await matsOffer();
  const { data: metaRaw } = await supabase.rpc("plan_meta");
  const meta = (metaRaw ?? {}) as PlanMeta;
  const left = daysLeft(biz);

  return (
    <>
      <section id="plan" className="card scroll-mt-4 space-y-2 p-4">
        <h2 className="eyebrow">⭐ Tu plan</h2>
        <p className="text-sm">
          Plan <b>{biz.plan === "free" ? `Prueba gratis (${planLabel(planKey({ plan: "pro", tier: biz.tier }), meta)} elegido)` : planLabel(planKey(biz), meta)}</b>
          {left != null ? (
            <>
              {" "}· vence en <b className="brand">{Math.max(0, left)} {left === 1 ? "día" : "días"}</b>
            </>
          ) : (
            " · sin vencimiento"
          )}
        </p>
        <PlanOffer slug={slug} name={biz.name} businessId={biz.id} supabase={supabase} mp={offer.mp} pick canPick={biz.plan === "free" || !isLive(biz)} />
      </section>
      {team && (
        <section className="space-y-2">
          <h2 className="eyebrow">👥 Tu equipo</h2>
          {(data ?? [])
            .filter((m) => m.role !== "owner")
            .map((m) => (
              <form key={m.user_id} action={setMemberPerms.bind(null, slug, m.user_id)} className="card space-y-2 p-3.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <b className="block truncate">{m.display_name || m.email}</b>
                    <span className="muted block truncate text-xs">{m.email}</span>
                  </span>
                  <button formAction={removeMember.bind(null, slug, m.user_id)} className={`${chip} shrink-0 border-red-400/45 text-red-300`}>
                    Quitar
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {PERMS.map((p) => (
                    <label key={p.key} className="flex items-center gap-2 rounded-lg border border-[var(--hair)] px-2.5 py-1.5 text-[13px]">
                      <input type="checkbox" name={`p_${p.key}`} defaultChecked={m.perms?.[p.key] !== false} className="h-4 w-4 accent-[var(--pk)]" />
                      {p.label}
                    </label>
                  ))}
                </div>
                <button className={`${chip} border-[var(--gold-line)] text-[var(--pk)]`}>Guardar permisos</button>
              </form>
            ))}
          <TeamForm slug={slug} />
        </section>
      )}

      {hasFeature(biz, "musica") && (
        <form action={saveMusic.bind(null, slug)} className="space-y-2">
          <h2 className="eyebrow">🎵 Música del local</h2>
          <p className="muted text-[13px]">Guardá tus playlists o links de YouTube y Spotify (hasta 12). En el inicio del panel elegís cuál escuchar.</p>
          <MusicEditor initial={musicList(biz.panel)} />
          <Save>Guardar música</Save>
        </form>
      )}

      {hasFeature(biz, "gcal") && <Calendario slug={slug} supabase={supabase} bizId={biz.id} />}

      {hasFeature(biz, "backups") && (
        <section className="space-y-2">
          <h2 className="eyebrow">💾 Copia de seguridad</h2>
          <p className="muted text-[13px]">Descargá todos los datos de tu tienda (servicios, turnos, pedidos, clientes, promos) en un archivo.</p>
          <Link href={`/${slug}/admin/backup`} className="btn btn-outline">
            Ver mis copias de seguridad
          </Link>
        </section>
      )}
    </>
  );
}

async function Calendario({ slug, supabase, bizId }: { slug: string; supabase: Awaited<ReturnType<typeof requireMember>>["supabase"]; bizId: string }) {
  const { data } = await supabase.from("cal_keys").select("key").eq("business_id", bizId).maybeSingle();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "mats-multi.multimats.workers.dev";
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
  const feed = data ? `${site}/cal/${slug}/${data.key}.ics` : "";
  return (
    <section className="space-y-2">
      <h2 className="eyebrow">📅 Google Calendar</h2>
      <p className="muted text-[13px]">Tus turnos aparecen solos en tu Google Calendar (o el calendario del iPhone). Se actualiza cada pocas horas.</p>
      {feed ? (
        <div className="card space-y-2 p-3.5 text-sm">
          <a
            href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(feed.replace(/^https:/, "webcal:"))}`}
            target="_blank"
            rel="noopener"
            className="btn btn-primary"
          >
            Agregar a mi Google Calendar
          </a>
          <a href={feed.replace(/^https:/, "webcal:")} className="btn btn-outline">
            Agregar al calendario del iPhone
          </a>
          <p className="muted break-all text-[11.5px]">{feed}</p>
          <form action={newCalKey.bind(null, slug)}>
            <button className="muted text-xs underline">Cambiar el link (el anterior deja de andar)</button>
          </form>
        </div>
      ) : (
        <form action={newCalKey.bind(null, slug)}>
          <button className="btn btn-outline">Crear mi link de calendario</button>
        </form>
      )}
    </section>
  );
}
