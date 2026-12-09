// Emails automáticos de la prueba gratis (Brevo), al dueño de cada tienda en prueba.
// Pasos: d1, d3, d7, d12 (faltan 3), fin (último día), r1/r3/r7 (después de vencer). Uno por tienda y por paso.
// Lo llama una vez por día el cron 'mats-prueba'. Mismos textos que src/lib/trial-steps.ts.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = Deno.env.get("SITE_URL") ?? "https://mats-multi.matiaslaferrere12.workers.dev";
const DAY = 864e5;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const money = (n: number) => "$" + Math.round(n).toLocaleString("es-AR");

function step(created: string, until: string | null, now: number) {
  const since = (now - new Date(created).getTime()) / DAY;
  if (!until) return since >= 7 ? "d7" : since >= 3 ? "d3" : "d1";
  const left = (new Date(until).getTime() - now) / DAY;
  if (left <= -7) return "r7";
  if (left <= -3) return "r3";
  if (left <= 0) return "r1";
  if (left <= 1) return "fin";
  if (left <= 3) return "d12";
  if (since >= 7) return "d7";
  if (since >= 3) return "d3";
  return "d1";
}

type Ctx = { name: string; slug: string; left: number; turnos: number; early: number; grace: number; founder?: string };
const SUBJECT: Record<string, (c: Ctx) => string> = {
  d1: (c) => `Tu tienda ${c.name} ya está lista ✨`,
  d3: (c) => `¿Cómo vas con ${c.name}?`,
  d7: () => `Una semana con Multi Mats`,
  d12: (c) => `Te quedan ${Math.max(1, Math.ceil(c.left))} días de prueba`,
  fin: () => `Hoy termina tu prueba gratis`,
  r1: (c) => `Tu tienda sigue abierta ${c.grace} días más`,
  r3: (c) => `${c.name} está en pausa (no se borró nada)`,
  r7: (c) => `Te guardamos ${c.name} tal cual la dejaste`,
};
function text(k: string, c: Ctx) {
  const shop = `${SITE}/${c.slug}`;
  const panel = `${SITE}/${c.slug}/admin`;
  const early = c.early > 0 ? ` Si activás antes de que termine la prueba, tenés ${c.early}% de descuento.` : "";
  const founder = c.founder ? ` Todavía tenés el precio fundador: ${c.founder} por mes, para siempre.` : "";
  const wins = c.turnos > 0 ? ` ¡Ya recibiste ${c.turnos} ${c.turnos === 1 ? "reserva" : "reservas"} online! 🎉` : "";
  switch (k) {
    case "d1": return { body: `¡Hola! Soy Maty de Multi Mats 👋 Tu tienda ${c.name} ya está lista. Primer paso: entrá a tu panel y cargá tus servicios, tu logo y tus datos de pago. Cualquier duda, respondé este mail.`, btn: "Ir a mi panel", url: panel };
    case "d3": return { body: `¿Cómo vas con ${c.name}? 😊 Si ya cargaste tus servicios, compartí tu link en Instagram y en tus estados así te empiezan a reservar solas: ${shop}`, btn: "Ver mi tienda", url: shop };
    case "d7": return { body: `Ya pasó una semana de tu prueba en Multi Mats.${wins} Tip: poné el link de tu tienda en la bio de Instagram y te reservan sin escribirte.`, btn: "Ver mi tienda", url: shop };
    case "d12": return { body: `Te quedan ${Math.max(1, Math.ceil(c.left))} días de prueba en ${c.name}.${wins}${early}${founder} Lo activás desde tu panel con Mercado Pago en un toque.`, btn: "Activar mi plan", url: panel };
    case "fin": return { body: `Hoy termina tu prueba gratis de ${c.name}.${early}${founder} Para que tus clientas sigan reservando, activá tu plan desde el panel.`, btn: "Activar mi plan", url: panel };
    case "r1": return { body: `Tu prueba terminó, pero te dejamos la tienda abierta ${c.grace} días más para que no pierdas reservas.${founder} Activala y sigue todo igual.`, btn: "Activar mi plan", url: panel };
    case "r3": return { body: `Tu tienda ${c.name} está en pausa, pero no se borró nada: tus servicios, tus clientas y tus reservas te esperan.${founder} Si la activás hoy, vuelve al instante.`, btn: "Reactivar mi tienda", url: panel };
    default: return { body: `Te guardamos ${c.name} tal cual la dejaste.${founder} ¿Te ayudamos a reactivarla? Es un toque desde tu panel.`, btn: "Reactivar mi tienda", url: panel };
  }
}

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfg } = await sb.from("push_cfg").select("secret").eq("id", 1).maybeSingle();
  if (!cfg?.secret || req.headers.get("x-push-secret") !== cfg.secret) return new Response("no", { status: 401 });
  const [{ data: sec }, { data: pc }, { data: rows, error }] = await Promise.all([
    sb.from("platform_secrets").select("brevo_key, brevo_sender").eq("id", 1).maybeSingle(),
    sb.from("platform_cfg").select("early_pct, grace_days, founder_price, founder_slots, price_month").eq("id", 1).maybeSingle(),
    sb.rpc("trial_targets"),
  ]);
  const key = Deno.env.get("BREVO_KEY") || sec?.brevo_key;
  const sender = Deno.env.get("BREVO_SENDER") || sec?.brevo_sender;
  if (!key || !sender) return Response.json({ ok: true, skip: "sin_brevo" });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  const { count: founders } = await sb.from("businesses").select("id", { count: "exact", head: true }).eq("founder", true);
  const founderOpen = pc?.founder_price && (founders ?? 0) < (pc?.founder_slots ?? 0);
  const now = Date.now();
  let sent = 0;
  for (const r of rows ?? []) {
    if (!r.email) continue;
    const k = step(r.created_at, r.active_until, now);
    if ((r.sent ?? []).includes(k)) continue;
    const c: Ctx = {
      name: r.name, slug: r.slug, turnos: r.turnos ?? 0, grace: pc?.grace_days ?? 0,
      left: r.active_until ? (new Date(r.active_until).getTime() - now) / DAY : 99,
      early: ["d12", "fin"].includes(k) ? (pc?.early_pct ?? 0) : 0,
      founder: founderOpen ? money(Math.min(Number(pc!.founder_price), Number(pc?.price_month ?? pc!.founder_price))) : undefined,
    };
    const t = text(k, c);
    const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;background:#0d0b08;color:#f3ede2;border-radius:16px">
<p style="color:#d4aa55;letter-spacing:3px;font-size:11px;text-transform:uppercase;margin:0 0 8px">Multi Mats</p>
<p style="font-size:15px;line-height:1.55;margin:0 0 6px">${esc(t.body)}</p>
<p style="margin:22px 0"><a href="${esc(t.url)}" style="background:#d4aa55;color:#17130b;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">${esc(t.btn)}</a></p>
</div>`;
    // Se marca antes de mandar: si Brevo falla, no se repite todos los días.
    const { error: dup } = await sb.from("trial_mails").insert({ business_id: r.id, step: k });
    if (dup) continue;
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { email: sender, name: "Multi Mats" }, to: [{ email: r.email }], replyTo: { email: sender }, subject: SUBJECT[k](c), htmlContent: html }),
    }).catch(() => null);
    if (res?.ok) sent++;
    else console.log("brevo_fail", r.slug, k, res?.status);
  }
  return Response.json({ ok: true, sent, total: rows?.length ?? 0 });
});
