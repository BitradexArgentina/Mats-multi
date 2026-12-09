// Recordatorio por email ~24 h antes del turno (Brevo). Lo llama cada hora el cron 'mats-recordar'.
// Usa la clave de Brevo y el remitente verificado: secretos BREVO_KEY/BREVO_SENDER o, si no están, platform_secrets (solo servidor). Sin ellos no hace nada.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = Deno.env.get("SITE_URL") ?? "https://mats-multi.matiaslaferrere12.workers.dev";
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Solo el cron (misma clave secreta que los avisos push).
  const { data: cfg } = await sb.from("push_cfg").select("secret").eq("id", 1).maybeSingle();
  if (!cfg?.secret || req.headers.get("x-push-secret") !== cfg.secret) return new Response("no", { status: 401 });
  const { data: sec } = await sb.from("platform_secrets").select("brevo_key, brevo_sender").eq("id", 1).maybeSingle();
  const key = Deno.env.get("BREVO_KEY") || sec?.brevo_key;
  const sender = Deno.env.get("BREVO_SENDER") || sec?.brevo_sender;
  if (!key || !sender) return Response.json({ ok: true, skip: "sin_brevo" });

  const { data: rows, error } = await sb.rpc("reminders_take", { p_limit: 200 });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  let sent = 0;
  for (const r of rows ?? []) {
    const when = new Intl.DateTimeFormat("es-AR", { timeZone: r.tz, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(r.starts_at));
    const link = r.token ? `${SITE}/pedido/${r.token}` : `${SITE}/${r.slug}`;
    const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;background:#0d0b08;color:#f3ede2;border-radius:16px">
<p style="color:#d4aa55;letter-spacing:3px;font-size:11px;text-transform:uppercase;margin:0 0 8px">Recordatorio de turno</p>
<h1 style="font-size:22px;margin:0 0 12px">¡Hola ${esc(r.name)}! Te esperamos mañana ✨</h1>
<p style="font-size:15px;line-height:1.5;margin:0 0 6px"><b>${esc(r.service)}</b></p>
<p style="font-size:15px;line-height:1.5;margin:0 0 6px">📅 ${esc(when)} h</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 6px">📍 ${esc(r.biz_name)}${r.address ? ` · ${esc(r.address)}` : ""}</p>
<p style="margin:20px 0"><a href="${esc(link)}" style="background:#d4aa55;color:#17130b;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Ver mi reserva</a></p>
<p style="font-size:12.5px;color:#a89f90">Si no podés venir, avisá desde el link de tu reserva así le damos el lugar a otra persona.</p>
</div>`;
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: sender, name: String(r.biz_name).slice(0, 60) },
        to: [{ email: r.email, name: String(r.name ?? "").slice(0, 60) }],
        subject: `Recordatorio: tu turno en ${r.biz_name} es mañana`,
        htmlContent: html,
      }),
    }).catch(() => null);
    if (res?.ok) sent++;
    // Si falla, se pierde ese recordatorio (no se manda dos veces); queda en los logs.
    else console.log("brevo_fail", r.booking, res?.status);
  }
  return Response.json({ ok: true, sent, total: rows?.length ?? 0 });
});
