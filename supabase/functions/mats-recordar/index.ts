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
  // Cuenta el mail en el cupo del día y, si la tienda es del plan Gratis, en su tope del mes. false = no se manda.
  // Si la base todavía no tiene el contador, sale igual.
  const canMail = async (slug: string, kind: string, prio = true) => {
    const { data, error } = await sb.rpc("mail_take_biz", { p_slug: slug, p_kind: kind, p_prio: prio });
    if (!error) return data !== false;
    const old = await sb.rpc("mail_take", { p_kind: kind, p_prio: prio });
    return old.error ? true : old.data !== false;
  };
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
      if (!(await canMail(r.slug, "comprobante"))) continue;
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

  const brevo = async (slug: string, kind: string, to: { email: string; name?: string }, from: string, subject: string, html: string) => {
    if (!(await canMail(slug, kind))) return false;
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { email: sender, name: from.slice(0, 60) }, to: [{ email: to.email, name: String(to.name ?? "").slice(0, 60) }], subject: subject.slice(0, 150), htmlContent: html }),
    }).catch(() => null);
    if (!res?.ok) console.log("brevo_fail", kind, res?.status);
    return !!res?.ok;
  };
  const absUrl = (u?: string) => (!u ? "" : u.startsWith("http") ? u : `${SITE}${u}`);

  // Turno confirmado: mail al cliente con día, hora, dirección y su link (uno por pedido).
  if (body?.conf) {
    const { data: list, error: ce } = await sb.rpc("conf_mail_take", { p_limit: 50 });
    if (ce) return Response.json({ ok: false, error: ce.message }, { status: 500 });
    let n = 0;
    for (const r of list ?? []) {
      const { data: bz } = await sb.from("businesses").select("brand").eq("slug", r.slug).maybeSingle();
      const logo = absUrl(bz?.brand?.logo);
      const first = String(r.name ?? "").trim().split(" ")[0];
      const fmt = (d: string) => new Intl.DateTimeFormat("es-AR", { timeZone: r.tz, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
      const its = (r.items ?? []) as { service: string; starts_at: string }[];
      const link = r.token ? `${SITE}/pedido/${r.token}/turno/${r.booking}` : `${SITE}/${r.slug}`;
      const rows = its.map((it) => `<tr><td style="padding:8px 0;font-size:15px;line-height:1.5;color:#f3ede2;border-bottom:1px solid #2b2418"><b>${esc(it.service)}</b><br><span style="color:#cfc6b6">📅 ${esc(fmt(it.starts_at))} h</span></td></tr>`).join("");
      const html = `<div style="background:#070605;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:480px;margin:auto;background:#0f0d0a;border:1px solid #3a2f1c;border-radius:18px;overflow:hidden;color:#f3ede2">
<div style="padding:24px 24px 8px;text-align:center">
${logo ? `<img src="${esc(logo)}" alt="" height="56" style="height:56px;width:auto;margin:0 auto 12px;display:block">` : ""}
<p style="color:#d4aa55;letter-spacing:3px;font-size:11px;text-transform:uppercase;margin:0 0 8px">Turno confirmado</p>
<h1 style="font-size:22px;line-height:1.3;margin:0 0 8px;font-weight:bold">${first ? `¡Listo ${esc(first)}!` : "¡Listo!"} Tu turno está confirmado ✓</h1>
<p style="font-size:15px;line-height:1.5;margin:0;color:#cfc6b6">Gracias por elegir <b style="color:#f3ede2">${esc(r.biz_name)}</b>. Te esperamos.</p>
</div>
<div style="padding:8px 24px"><table role="presentation" style="width:100%">${rows}${r.address ? `<tr><td style="padding:8px 0;font-size:15px;color:#f3ede2">📍 ${esc(r.address)}</td></tr>` : ""}</table></div>
<div style="padding:16px 24px 6px;text-align:center"><a href="${esc(link)}" style="display:block;background:#d4aa55;color:#17130b;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Ver mi turno</a></div>
<p style="font-size:13px;line-height:1.5;color:#a89f90;margin:0;padding:10px 24px 22px;text-align:center">Desde ese link podés cambiar el día o cancelar. Un día antes te mandamos un recordatorio. 💛</p>
</div></div>`;
      const when = its[0] ? fmt(its[0].starts_at) : "";
      if (await brevo(r.slug, "confirmacion", { email: r.email, name: r.name }, String(r.biz_name), `Turno confirmado en ${r.biz_name}${when ? ` · ${when} h` : ""}`, html)) n++;
    }
    // Turno reprogramado (por el cliente o por el negocio): mail con el día y el horario nuevos.
    let mv = 0;
    const { data: moved } = await sb.rpc("move_mail_take", { p_limit: 50 });
    for (const r of moved ?? []) {
      const logo = absUrl(r.logo ?? undefined);
      const first = String(r.name ?? "").trim().split(" ")[0];
      const when = new Intl.DateTimeFormat("es-AR", { timeZone: r.tz, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(r.starts_at));
      const link = r.token ? `${SITE}/pedido/${r.token}/turno/${r.booking}` : `${SITE}/${r.slug}`;
      const html = `<div style="background:#070605;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:480px;margin:auto;background:#0f0d0a;border:1px solid #3a2f1c;border-radius:18px;overflow:hidden;color:#f3ede2">
<div style="padding:24px 24px 8px;text-align:center">
${logo ? `<img src="${esc(logo)}" alt="" height="56" style="height:56px;width:auto;margin:0 auto 12px;display:block">` : ""}
<p style="color:#d4aa55;letter-spacing:3px;font-size:11px;text-transform:uppercase;margin:0 0 8px">Turno reprogramado</p>
<h1 style="font-size:22px;line-height:1.3;margin:0 0 8px;font-weight:bold">${first ? `¡Hola ${esc(first)}!` : "¡Hola!"} Tu turno tiene nuevo horario</h1>
<p style="font-size:15px;line-height:1.5;margin:0;color:#cfc6b6">Te esperamos en <b style="color:#f3ede2">${esc(r.biz_name)}</b> en la nueva fecha:</p>
</div>
<div style="padding:8px 24px"><table role="presentation" style="width:100%"><tr><td style="padding:8px 0;font-size:15px;line-height:1.5;color:#f3ede2;border-bottom:1px solid #2b2418"><b>${esc(r.service)}</b><br><span style="color:#cfc6b6">📅 ${esc(when)} h</span></td></tr>${r.address ? `<tr><td style="padding:8px 0;font-size:15px;color:#f3ede2">📍 ${esc(r.address)}</td></tr>` : ""}</table></div>
<div style="padding:16px 24px 6px;text-align:center"><a href="${esc(link)}" style="display:block;background:#d4aa55;color:#17130b;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Ver mi turno</a></div>
<p style="font-size:13px;line-height:1.5;color:#a89f90;margin:0;padding:10px 24px 22px;text-align:center">Un día antes te mandamos un recordatorio. 💛</p>
</div></div>`;
      if (await brevo(r.slug, "reprogramado", { email: r.email, name: r.name }, String(r.biz_name), `Tu turno en ${r.biz_name} cambió · ${when} h`, html)) mv++;
    }
    return Response.json({ ok: true, conf: n, moved: mv });
  }

  // Aviso al dueño: su plan vence en 3 días o menos (una vez por vencimiento).
  const { data: exps } = await sb.rpc("exp_mail_take");
  for (const e of exps ?? []) {
    const until = new Intl.DateTimeFormat("es-AR", { timeZone: e.tz, weekday: "long", day: "numeric", month: "long" }).format(new Date(e.active_until));
    const pay = `${SITE}/${e.slug}/admin/cuenta#plan`;
    const amount = Number(e.amount ?? 0) > 0 ? `$${Math.round(Number(e.amount)).toLocaleString("es-AR")}` : "";
    const html = `<div style="background:#f3efe7;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e6dfd2">
<div style="background:#14110d;padding:22px;text-align:center"><img src="${SITE}/brand/mats-logo-white.png" alt="Multi Mats" height="54" style="height:54px;width:auto;display:block;margin:0 auto"></div>
<div style="padding:26px 26px 8px;color:#2b2720;font-size:15px;line-height:1.65">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#1d1a15">Tu plan vence el ${esc(until)}</h1>
<p style="margin:0 0 12px">Para que <b>${esc(e.name)}</b> siga recibiendo reservas sin cortes, renová <b>${esc(e.plan)}</b>${amount ? ` (${esc(amount)} por mes)` : ""}. Se paga con Mercado Pago en un minuto y no cambia nada de lo que tenés cargado.</p>
<div style="text-align:center;margin:20px 0 14px"><a href="${esc(pay)}" style="display:inline-block;background:#b8913f;color:#ffffff;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Renovar mi plan</a></div>
<p style="margin:0 0 12px;font-size:13px;color:#7a7365">Si ya lo pagaste, ignorá este mail.</p>
</div>
<div style="padding:14px 26px 24px;font-size:12px;color:#8a8273;line-height:1.6;border-top:1px solid #f0ebe1">¿Dudas? Respondé este mail.<br>Multi Mats</div>
</div></div>`;
    await brevo(e.slug, "vencimiento", { email: e.email }, "Multi Mats", `Tu plan de ${e.name} vence el ${until}`, html);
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
    if (!(await canMail(r.slug, "recordatorio"))) continue;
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
  // «¿Cómo te fue?»: 2 a 30 horas después del turno, pide la reseña con estrellas (una vez por turno).
  // No es prioritario: si el cupo del día ya pasó los 200 mails, frena y deja lugar a recordatorios y accesos.
  let asked = 0;
  const { data: revs } = await sb.rpc("rev_mail_take", { p_limit: 25 });
  for (const r of revs ?? []) {
    const { data: bz } = await sb.from("businesses").select("name, slug, brand").eq("id", r.business_id).maybeSingle();
    if (!bz) continue;
    if (!(await canMail(bz.slug, "resena", false))) continue;
    const logo = abs(bz.brand?.logo);
    const first = String(r.name ?? "").trim().split(" ")[0];
    const link = `${SITE}/pedido/${r.token}/turno/${r.booking_id}?r=1`;
    const star = (n: number) => `<a href="${esc(`${link}&s=${n}`)}" style="display:inline-block;margin:0 3px;font-size:34px;line-height:1;color:#d4aa55;text-decoration:none">★</a>`;
    const html = `<div style="background:#070605;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:480px;margin:auto;background:#0f0d0a;border:1px solid #3a2f1c;border-radius:18px;overflow:hidden;color:#f3ede2">
<div style="padding:26px 24px 8px;text-align:center">
${logo ? `<img src="${esc(logo)}" alt="" height="56" style="height:56px;width:auto;margin:0 auto 12px;display:block">` : ""}
<p style="color:#d4aa55;letter-spacing:3px;font-size:11px;text-transform:uppercase;margin:0 0 8px">Tu opinión</p>
<h1 style="font-size:22px;line-height:1.3;margin:0 0 8px;font-weight:bold">${first ? `¡Hola ${esc(first)}!` : "¡Hola!"} ¿Cómo te fue?</h1>
<p style="font-size:15px;line-height:1.5;margin:0;color:#cfc6b6">Gracias por elegir <b style="color:#f3ede2">${esc(bz.name)}</b> para tu <b style="color:#f3ede2">${esc(r.service)}</b>. Contanos con un toque qué te pareció: ayuda a otras personas a elegir.</p>
</div>
<div style="padding:16px 24px 4px;text-align:center">${[1, 2, 3, 4, 5].map(star).join("")}</div>
<div style="padding:12px 24px 8px;text-align:center"><a href="${esc(link)}" style="display:block;background:#d4aa55;color:#17130b;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Dejar mi opinión</a></div>
<p style="font-size:13px;line-height:1.5;color:#a89f90;margin:0;padding:10px 24px 22px;text-align:center">Te lleva 10 segundos. ¡Muchas gracias! 💛</p>
</div></div>`;
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: sender, name: String(bz.name).slice(0, 60) },
        to: [{ email: r.email, name: String(r.name ?? "").slice(0, 60) }],
        subject: `${first ? `${first}, ` : ""}¿cómo te fue en ${bz.name}?`.slice(0, 150),
        htmlContent: html,
      }),
    }).catch(() => null);
    if (res?.ok) asked++;
    else console.log("brevo_fail", "resena", res?.status);
  }

  return Response.json({ ok: true, sent, total: rows?.length ?? 0, asked });
});
