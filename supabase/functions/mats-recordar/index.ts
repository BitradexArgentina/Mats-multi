// Recordatorio por email ~24 h antes del turno (Brevo). Lo llama cada hora el cron 'mats-recordar'.
// Usa la clave de Brevo y el remitente verificado: secretos BREVO_KEY/BREVO_SENDER o, si no están, platform_secrets (solo servidor). Sin ellos no hace nada.
import { createClient } from "jsr:@supabase/supabase-js@2";

// Dirección pública de Multi Mats (un SITE_URL viejo de workers.dev se ignora).
const ENV_SITE = Deno.env.get("SITE_URL") ?? "";
const SITE = ENV_SITE && !ENV_SITE.includes("workers.dev") ? ENV_SITE.replace(/\/$/, "") : "https://mats-multi.multimats.workers.dev";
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

  const body = await req.json().catch(() => ({}));
  // Reservas por transferencia sin comprobante: aviso (15 min) y horario liberado (30 min).
  if (body?.nowa) {
    const { data: list } = await sb.rpc("nowa_mail_take", { p_limit: 50 });
    let n = 0;
    for (const r of list ?? []) {
      const first = String(r.name ?? "").trim().split(" ")[0];
      const when = r.starts_at ? new Intl.DateTimeFormat("es-AR", { timeZone: r.tz, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(r.starts_at)) : "";
      const free = r.kind === "free";
      const link = free ? `${SITE}/${r.slug}` : `${SITE}/pedido/${r.token}`;
      const html = `<div style="background:#070605;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:480px;margin:auto;background:#0f0d0a;border:1px solid #3a2f1c;border-radius:18px;overflow:hidden;color:#f3ede2">
<div style="padding:24px 24px 8px;text-align:center">
<p style="color:#d4aa55;letter-spacing:3px;font-size:11px;text-transform:uppercase;margin:0 0 8px">${free ? "Horario liberado" : "Tu reserva está por liberarse"}</p>
<h1 style="font-size:21px;line-height:1.3;margin:0 0 10px;font-weight:bold">${first ? `¡Hola ${esc(first)}!` : "¡Hola!"} Gracias por elegir ${esc(r.biz_name)}</h1>
<p style="font-size:15px;line-height:1.6;margin:0;color:#cfc6b6">${free
        ? `Como no recibimos el comprobante, el turno de <b style="color:#f3ede2">${esc(r.service)}</b> del ${esc(when)} h quedó disponible para otra persona. Si todavía querés venir, podés reservar de nuevo en un minuto.`
        : `Te guardamos el turno de <b style="color:#f3ede2">${esc(r.service)}</b> del ${esc(when)} h, pero todavía no nos llegó el comprobante. Envialo por WhatsApp en los próximos 15 minutos para que el horario siga siendo tuyo.`}</p>
</div>
<div style="padding:18px 24px 24px;text-align:center"><a href="${esc(link)}" style="display:inline-block;background:#d4aa55;color:#17130b;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">${free ? "Reservar de nuevo" : "Enviar mi comprobante"}</a></div>
</div></div>`;
      // Cuenta el mail en el cupo diario de Brevo (si la base todavía no tiene el contador, sale igual).
      await sb.rpc("mail_take", { p_kind: "comprobante", p_prio: true });
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          sender: { email: sender, name: String(r.biz_name).slice(0, 60) },
          to: [{ email: r.email, name: String(r.name ?? "").slice(0, 60) }],
          subject: free ? `Tu horario en ${r.biz_name} quedó libre` : `Tu reserva en ${r.biz_name} está por liberarse`,
          htmlContent: html,
        }),
      }).catch(() => null);
      if (res?.ok) n++;
    }
    return Response.json({ ok: true, nowa: n });
  }

  const { data: rows, error } = await sb.rpc("reminders_take", { p_limit: 200 });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  let sent = 0;
  // Foto y logo de cada tienda para que el mail se vea con su marca.
  const brands = new Map<string, { logo?: string; cover?: string }>();
  const abs = (u?: string) => (!u ? "" : u.startsWith("http") ? u : `${SITE}${u}`);
  for (const r of rows ?? []) {
    if (!brands.has(r.slug)) {
      const { data: bz } = await sb.from("businesses").select("brand").eq("slug", r.slug).maybeSingle();
      brands.set(r.slug, (bz?.brand ?? {}) as { logo?: string; cover?: string });
    }
    const br = brands.get(r.slug)!;
    const cover = abs(br.cover);
    const logo = abs(br.logo);
    const first = String(r.name ?? "").trim().split(" ")[0];
    const when = new Intl.DateTimeFormat("es-AR", { timeZone: r.tz, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(r.starts_at));
    const link = r.token ? `${SITE}/pedido/${r.token}/turno/${r.booking}` : `${SITE}/${r.slug}`;
    // «Confirmo que voy»: abre su turno y se confirma solo (bk_client_ok). Sin link de pedido, solo se ve la tienda.
    const okLink = r.token ? `${link}?ok=1` : "";
    const row = (icon: string, t: string) =>
      `<tr><td style="padding:6px 0;font-size:15px;line-height:1.5;color:#f3ede2"><span style="display:inline-block;width:26px">${icon}</span>${t}</td></tr>`;
    const html = `<div style="background:#070605;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:480px;margin:auto;background:#0f0d0a;border:1px solid #3a2f1c;border-radius:18px;overflow:hidden;color:#f3ede2">
${cover ? `<img src="${esc(cover)}" alt="${esc(r.biz_name)}" width="480" style="display:block;width:100%;height:auto;border:0">` : ""}
<div style="padding:24px 24px 8px;text-align:center">
${logo ? `<img src="${esc(logo)}" alt="" height="56" style="height:56px;width:auto;margin:0 auto 12px;display:block">` : ""}
<p style="color:#d4aa55;letter-spacing:3px;font-size:11px;text-transform:uppercase;margin:0 0 8px">Recordatorio de turno</p>
<h1 style="font-size:22px;line-height:1.3;margin:0 0 8px;font-weight:bold">¡Hola ${esc(first)}! Te esperamos mañana ✨</h1>
<p style="font-size:15px;line-height:1.5;margin:0;color:#cfc6b6">Gracias por elegir <b style="color:#f3ede2">${esc(r.biz_name)}</b>. Ya tenemos todo listo para vos.</p>
</div>
<div style="padding:8px 24px"><table role="presentation" style="width:100%;border-top:1px solid #2b2418;border-bottom:1px solid #2b2418;padding:8px 0">
${row("💆", `<b>${esc(r.service)}</b>`)}${row("📅", `${esc(when)} h`)}${r.address ? row("📍", esc(r.address)) : ""}
</table></div>
<div style="padding:18px 24px 6px;text-align:center">${okLink ? `<a href="${esc(okLink)}" style="display:block;background:#d4aa55;color:#17130b;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:16px">✓ Confirmo que voy</a>` : ""}
<a href="${esc(link)}" style="display:block;margin-top:10px;border:1px solid #3a2f1c;color:#f3ede2;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:14px">${okLink ? "Cambiar día o cancelar" : "Ver mi turno"}</a></div>
<p style="font-size:13px;line-height:1.5;color:#a89f90;margin:0;padding:10px 24px 22px;text-align:center">Si no podés venir, avisanos desde ese link así le damos el lugar a otra persona. ¡Muchas gracias! 💛</p>
</div></div>`;
    // Cuenta el mail en el cupo diario de Brevo (si la base todavía no tiene el contador, sale igual).
    await sb.rpc("mail_take", { p_kind: "recordatorio", p_prio: true });
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: sender, name: String(r.biz_name).slice(0, 60) },
        to: [{ email: r.email, name: String(r.name ?? "").slice(0, 60) }],
        subject: `${first ? `${first}, ` : ""}te esperamos mañana en ${r.biz_name} ✨`,
        htmlContent: html,
      }),
    }).catch(() => null);
    if (res?.ok) sent++;
    // Si falla, se pierde ese recordatorio (no se manda dos veces); queda en los logs.
    else console.log("brevo_fail", r.booking, res?.status);
  }
  return Response.json({ ok: true, sent, total: rows?.length ?? 0 });
});
