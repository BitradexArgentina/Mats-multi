// Avisos push de Mats (Supabase Edge Function, gratis). La llaman los triggers de la base con un secreto.
// Manda la notificación a los celulares del equipo de la tienda (business_members), como en Luciana.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "jsr:@supabase/supabase-js@2";

const TZ = "America/Argentina/Buenos_Aires";
// Dirección oficial: los avisos de suscripciones hechas en direcciones viejas (onrender, matiaslaferrere12)
// llegaban repetidos al mismo celular. Solo se usa la de la dirección actual.
const ORIGIN = "https://mats-multi.multimats.workers.dev";
const SINCE = Date.parse("2026-12-14T05:50:00Z"); // cambio de dirección; las viejas sin origen son anteriores
const current = (s: { origin?: string | null; created_at?: string }) => (s.origin ? s.origin === ORIGIN : Date.parse(s.created_at ?? "") >= SINCE);
const money = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(n || 0));
const when = (iso: string, tz: string) =>
  new Date(iso).toLocaleString("es-AR", { timeZone: tz || TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

Deno.serve(async (req: Request) => {
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: cfg } = await sb.from("push_cfg").select("*").eq("id", 1).single();
    if (!cfg || req.headers.get("x-push-secret") !== cfg.secret) return new Response("no", { status: 401 });
    const b = await req.json();

    // Logo de la tienda como ícono del aviso (si es un link https); si no, el de Mats.
    const logoOf = async (id: string) => {
      const { data } = await sb.from("businesses").select("brand").eq("id", id).single();
      const u = String(data?.brand?.logo ?? "");
      return /^https:\/\//.test(u) ? u : `${ORIGIN}/brand/icon-192.png`;
    };
    let payload: string;
    let userIds: string[] = [];
    if (b.test) {
      payload = JSON.stringify({ title: "🔔 Aviso de prueba", body: "Así te va a llegar cuando entre una reserva nueva.", url: "/plataforma" });
      userIds = [String(b.user)];
    } else if (b.kind === "order") {
      const { data: o } = await sb.from("orders").select("id, no, business_id, customer, total, due, pay").eq("id", b.order).single();
      if (!o) return new Response("sin pedido", { status: 404 });
      const { data: biz } = await sb.from("businesses").select("slug, name, tz").eq("id", o.business_id).single();
      const { data: bks } = await sb.from("bookings").select("service, starts_at").eq("order_id", o.id).order("starts_at");
      const name = `${o.customer?.n ?? ""} ${o.customer?.a ?? ""}`.trim() || "Un cliente";
      const first = (bks ?? [])[0];
      payload = JSON.stringify({
        title: first ? `🔔 Nueva reserva #${o.no}` : `🔔 Nuevo pedido #${o.no}`,
        body: first
          ? `${name} · ${first.service} · ${when(first.starts_at, biz?.tz)}${(bks ?? []).length > 1 ? ` (+${bks!.length - 1})` : ""}`
          : `${name} · ${money(o.total)}`,
        url: biz ? `/${biz.slug}/admin/agenda` : "/",
        tag: `pedido-${o.id}`,
        icon: await logoOf(o.business_id),
      });
      const { data: mem } = await sb.from("business_members").select("user_id").eq("business_id", o.business_id);
      userIds = (mem ?? []).map((m: { user_id: string }) => m.user_id);
    } else if (b.kind === "cambio") {
      const { data: k } = await sb.from("bookings").select("business_id, service, starts_at, customer").eq("id", b.booking).single();
      if (!k) return new Response("sin turno", { status: 404 });
      const { data: biz } = await sb.from("businesses").select("slug, tz").eq("id", k.business_id).single();
      const name = k.customer?.n || "Un cliente";
      payload = JSON.stringify({
        title: b.action === "cancel" ? "❌ Turno cancelado por el cliente" : "🔄 Turno reprogramado por el cliente",
        body: `${name} · ${k.service}${b.action === "cancel" ? "" : ` · ahora ${when(k.starts_at, biz?.tz)}`}`,
        url: biz ? `/${biz.slug}/admin/agenda` : "/",
        tag: `turno-${b.booking}`,
        icon: await logoOf(k.business_id),
      });
      // También queda como novedad en el Inicio del panel.
      await sb.from("biz_events").insert({
        business_id: k.business_id,
        kind: "cambio",
        icon: b.action === "cancel" ? "❌" : "🔄",
        title: b.action === "cancel" ? "Turno cancelado por el cliente" : "Turno reprogramado por el cliente",
        body: `${name} · ${k.service}${b.action === "cancel" ? "" : ` · ahora ${when(k.starts_at, biz?.tz)}`}`,
        url: biz ? `/${biz.slug}/admin/agenda` : "",
        ref: `cb:${b.booking}:${Date.now()}`,
      });
      const { data: mem } = await sb.from("business_members").select("user_id").eq("business_id", k.business_id);
      userIds = (mem ?? []).map((m: { user_id: string }) => m.user_id);
    } else if (b.kind === "event") {
      // Novedad del panel (gift card, lista de espera, retoques, cumpleaños, turnos de mañana).
      const { data: ev } = await sb.from("biz_events").select("*").eq("id", b.event).single();
      if (!ev) return new Response("sin novedad", { status: 404 });
      payload = JSON.stringify({ title: `${ev.icon} ${ev.title}`, body: ev.body, url: ev.url || "/", tag: `ev-${ev.id}`, icon: await logoOf(ev.business_id) });
      const { data: mem } = await sb.from("business_members").select("user_id").eq("business_id", ev.business_id);
      userIds = (mem ?? []).map((m: { user_id: string }) => m.user_id);
    } else if (b.kind === "transfer") {
      // Panel maestro: entró un comprobante de transferencia para aprobar. Va a los celulares de Mats (platform_admins).
      const { data: t } = await sb.from("abono_transfers").select("id, business_id, amount, kind").eq("id", b.transfer).single();
      if (!t) return new Response("sin transferencia", { status: 404 });
      const { data: biz } = await sb.from("businesses").select("name").eq("id", t.business_id).single();
      payload = JSON.stringify({
        title: "💸 Transferencia para aprobar",
        body: `${biz?.name ?? "Una tienda"} · ${money(t.amount)}${t.kind === "cambio" ? " · cambio de plan" : ""}`,
        url: "/plataforma?s=solicitudes#transferencias",
        tag: `tr-${t.id}`,
      });
      const { data: adm } = await sb.from("platform_admins").select("user_id");
      userIds = (adm ?? []).map((m: { user_id: string }) => m.user_id);
    } else {
      return new Response("tipo desconocido", { status: 400 });
    }
    if (!userIds.length) return Response.json({ ok: true, sent: 0 });

    webpush.setVapidDetails("mailto:avisos@mats.app", cfg.vapid_pub, cfg.vapid_priv);
    const { data: all } = await sb.from("push_subs").select("*").in("user_id", [...new Set(userIds)]);
    // Una sola por celular: misma dirección de envío = mismo aparato.
    const subs = [...new Map((all ?? []).filter(current).map((s: { endpoint: string }) => [s.endpoint, s])).values()];
    let sent = 0;
    let gone = 0;
    const errs: string[] = [];
    await Promise.all(
      (subs as { id: string; endpoint: string; p256dh: string; auth: string }[]).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
            TTL: 86400,
            urgency: "high",
          });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          errs.push(String(code ?? (e as Error).message));
          if (code === 404 || code === 410) {
            gone++;
            await sb.from("push_subs").delete().eq("id", s.id);
          }
        }
      }),
    );
    return Response.json({ ok: true, sent, gone, errs });
  } catch (e) {
    return Response.json({ ok: false, error: String(e) }, { status: 500 });
  }
});
