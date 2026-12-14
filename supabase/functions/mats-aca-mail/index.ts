// Mail de la academia: comprobante de cada pago (seña, cuota, saldo o total), accesos al campus
// y avisos al expulsar o volver a habilitar a un estudiante.
// Lo llama la base (aca_mail_queue) con la clave secreta de los avisos. Espera unos segundos para juntar
// en UN solo mail el pago y el acceso de la misma inscripción, y lo manda con Brevo con la marca de la tienda.
import { createClient } from "jsr:@supabase/supabase-js@2";

// Dirección pública de Multi Mats (un SITE_URL viejo de workers.dev se ignora).
const ENV_SITE = Deno.env.get("SITE_URL") ?? "";
const SITE = ENV_SITE && !ENV_SITE.includes("workers.dev") ? ENV_SITE.replace(/\/$/, "") : "https://mats-multi.multimats.workers.dev";
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const money = (n: unknown) => "$" + Math.round(Number(n ?? 0)).toLocaleString("es-AR");
const hex = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : "#b8913f");

type Row = { id: number; business_id: string; student_id: number; kind: string; label: string | null; amount: number | null; pass: string | null; created_at: string };

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfg } = await sb.from("push_cfg").select("secret").eq("id", 1).maybeSingle();
  if (!cfg?.secret || req.headers.get("x-push-secret") !== cfg.secret) return new Response("no", { status: 401 });
  const body = await req.json().catch(() => ({}));
  const sid = Number(body?.student);
  if (!Number.isInteger(sid) || sid <= 0) return Response.json({ ok: false }, { status: 400 });

  // Juntar lo que llega casi junto (pago aprobado + usuario creado).
  await new Promise((r) => setTimeout(r, 7000));
  const { data: rows, error } = await sb.rpc("aca_mail_take", { p_student: sid });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  const list = (rows ?? []) as Row[];
  if (!list.length) return Response.json({ ok: true, skip: "nada" });

  const { data: sec } = await sb.from("platform_secrets").select("brevo_key, brevo_sender").eq("id", 1).maybeSingle();
  const key = Deno.env.get("BREVO_KEY") || sec?.brevo_key;
  const sender = Deno.env.get("BREVO_SENDER") || sec?.brevo_sender;
  if (!key || !sender) {
    await sb.rpc("aca_mail_fail", { p_ids: list.map((r) => r.id), p_pass: list.map((r) => r.pass).find(Boolean) ?? null });
    return Response.json({ ok: false, skip: "sin_brevo" });
  }

  const { data: st } = await sb.from("academia_students").select("id, business_id, name, email, course_id, status, user_id, data, created_at").eq("id", sid).maybeSingle();
  if (!st?.email || String(st.email).toLowerCase().endsWith("@alumnos.multimats.app")) return Response.json({ ok: true, skip: "sin_email" });
  const [{ data: biz }, { data: acfg }] = await Promise.all([
    sb.from("businesses").select("name, slug, brand, contact").eq("id", st.business_id).maybeSingle(),
    sb.from("academia_cfg").select("val").eq("business_id", st.business_id).eq("key", "state").maybeSingle(),
  ]);
  if (!biz) return Response.json({ ok: true, skip: "sin_tienda" });
  const course = ((acfg?.val?.courses ?? []) as { id: string; t?: string; accs?: boolean; tipo?: string }[]).find((c) => c.id === st.course_id);
  const s = (st.data?.s ?? {}) as Record<string, unknown>;
  const name = String(biz.name ?? "").trim();
  const first = String(st.name ?? "").trim().split(" ")[0];
  const abs = (u?: string) => (!u ? "" : u.startsWith("http") ? u : `${SITE}${u}`);
  const logo = abs(biz.brand?.logo);
  const color = hex(biz.brand?.primary);
  const wa = String(biz.contact?.whatsapp ?? "").replace(/\D/g, "");
  const base = `${SITE}/${biz.slug}/academia`;
  const login = `${base}#/ingresar/${encodeURIComponent(String(st.email).toLowerCase())}`;

  // Expulsión o vuelta al campus: mail corto e informativo (sin comprobante).
  const stateRows = list.filter((r) => r.kind === "baja" || r.kind === "reactiva");
  if (stateRows.length && !list.some((r) => r.kind === "pago" || r.kind === "acceso")) {
    const on = stateRows[stateRows.length - 1].kind === "reactiva";
    const cur0 = esc(course?.t ?? "tu curso");
    const exp = Number(s.exp ?? 0);
    const until = exp && exp < 4102444800000 - 86400000 * 400
      ? new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "long", year: "numeric" }).format(new Date(exp))
      : "";
    const msg = on
      ? `Ya podés volver a entrar al campus de <b>${esc(name)}</b> y seguir con <b>${cur0}</b>${until ? ` (acceso hasta el ${esc(until)})` : ""}. Entrás con tu usuario y tu clave de siempre.`
      : `Te contamos que tu acceso a <b>${cur0}</b> en el campus de <b>${esc(name)}</b> quedó desactivado. Si creés que es un error o querés volver, escribinos y lo vemos juntos.`;
    const btn = on
      ? `<a href="${esc(login)}" style="display:inline-block;background:${color};color:#ffffff;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Entrar al campus</a>`
      : wa
        ? `<a href="https://wa.me/${wa}" style="display:inline-block;background:${color};color:#ffffff;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Escribir por WhatsApp</a>`
        : "";
    const html0 = `<div style="background:#f3efe7;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e6dfd2">
<div style="background:#14110d;padding:22px;text-align:center">${logo ? `<img src="${esc(logo)}" alt="${esc(name)}" height="60" style="height:60px;width:auto;display:block;margin:0 auto">` : `<b style="color:#fff;font-size:20px">${esc(name)}</b>`}
<p style="margin:10px 0 0;color:#d8cdb8;font-size:12px;letter-spacing:2px;text-transform:uppercase">Academia ${esc(name)}</p></div>
<div style="padding:24px">
<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#1d1a15">${first ? `¡Hola ${esc(first)}! ` : "¡Hola! "}${on ? "Tu acceso está activo de nuevo" : "Tu acceso al campus se desactivó"}</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#4a443a">${msg}</p>
${btn ? `<div style="text-align:center;margin-top:20px">${btn}</div>` : ""}
</div>
<div style="padding:0 24px 24px;text-align:center;font-size:13px;color:#7a7365;line-height:1.6">Gracias por formar parte de ${esc(name)}.</div></div>
<p style="text-align:center;font-size:11px;color:#a59d8e;margin:14px 0 0">${esc(name)} · Plataforma Multi Mats</p></div>`;
    // Cuenta el mail en el cupo diario de Brevo (si la base todavía no tiene el contador, sale igual).
    await sb.rpc("mail_take", { p_kind: "aca_estado", p_prio: true });
    const r0 = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: sender, name: `Academia ${name}`.slice(0, 60) },
        to: [{ email: String(st.email).toLowerCase(), name: String(st.name ?? "").slice(0, 60) }],
        subject: (on ? `Tu acceso al campus está activo de nuevo · ${name}` : `Tu acceso al campus se desactivó · ${name}`).slice(0, 150),
        htmlContent: html0,
      }),
    }).catch(() => null);
    if (!r0?.ok) await sb.rpc("aca_mail_fail", { p_ids: list.map((r) => r.id), p_pass: null });
    return Response.json({ ok: !!r0?.ok, sent: list.length });
  }

  const pays = list.filter((r) => r.kind === "pago");
  const acc = list.filter((r) => r.kind === "acceso");
  const pass = acc.map((r) => r.pass).find(Boolean) ?? "";
  const total = Number(s.total ?? 0);
  const paid = Number(s.paid ?? 0);
  const left = Math.max(total - paid, 0);
  const cuotas = Math.max(Number(s.cuotas ?? 1), 1);
  const paidN = Number(s.paidN ?? 0);
  const access = st.status === "pagado" || (st.status === "senia" && !!course?.accs) || acc.length > 0;
  const tz = "America/Argentina/Buenos_Aires";
  const when = new Intl.DateTimeFormat("es-AR", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(list[list.length - 1].created_at));
  const ord = String(s.ord ?? `AC-${String(sid).padStart(5, "0")}`);
  const via = s.mp ? "Mercado Pago" : String(s.pay ?? "") || "Transferencia";

  const tr = (k: string, v: string, strong = false) =>
    `<tr><td style="padding:8px 0;color:#6b6457;font-size:14px;vertical-align:top">${k}</td><td style="padding:8px 0 8px 12px;text-align:right;font-size:14px;color:#1d1a15;word-break:break-word;${strong ? "font-weight:bold" : ""}">${v}</td></tr>`;
  // Dato para copiar: etiqueta arriba y valor abajo, a todo el ancho (no se corta en el celular).
  const field = (k: string, v: string, mono = false) =>
    `<div style="padding:10px 0;border-bottom:1px solid #eadfca"><div style="font-size:12px;color:#8a8273;margin-bottom:3px">${k}</div><div style="font-size:${mono ? "18px" : "16px"};font-weight:bold;color:#1d1a15;overflow-wrap:anywhere;word-break:normal;${mono ? "font-family:Courier New,monospace;letter-spacing:1px" : ""}">${v}</div></div>`;
  const cur = esc(course?.t ?? "tu curso");
  const isCuota = pays.some((p) => String(p.label ?? "").startsWith("Cuota"));

  const receipt = pays.length
    ? `<div style="padding:6px 24px 4px">
<p style="margin:18px 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${color};font-weight:bold">Comprobante de pago</p>
<table role="presentation" width="100%" style="border-collapse:collapse;border-top:1px solid #e9e3d8;border-bottom:1px solid #e9e3d8">
${tr("Comprobante", esc(`${ord}-${pays[pays.length - 1].id}`))}
${tr("Fecha", esc(when) + " h")}
${tr("Curso", cur)}
${pays.map((p) => tr(esc(p.label ?? "Pago"), money(p.amount), true)).join("")}
${tr("Medio de pago", esc(via))}
${total > 0 ? tr("Total del curso", money(total)) : ""}
${total > 0 ? tr("Pagado hasta hoy", money(Math.min(paid, total))) : ""}
${total > 0 && left > 0 ? tr(s.mode === "cuotas" ? `Faltan ${Math.max(cuotas - paidN, 0)} cuota(s)` : "Saldo pendiente", money(left), true) : ""}
</table>
<p style="margin:8px 0 0;font-size:11px;color:#9a9284">Comprobante de pago emitido por ${esc(name)}. No es una factura.</p>
</div>`
    : "";

  const accessHtml = access
    ? `<div style="margin:20px 24px 6px;padding:18px 18px 20px;border-radius:14px;background:#faf7f1;border:1px solid #eadfca">
<p style="margin:0 0 4px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${color};font-weight:bold">Tus datos para entrar al campus</p>
${field("Usuario", esc(String(st.email).toLowerCase()))}
${pass ? field("Clave temporal", esc(pass), true) : field("Clave", "La misma que ya usás")}
<p style="margin:12px 0 0;font-size:13px;color:#5d574b;line-height:1.55">${pass ? "Por seguridad, la primera vez que entres te vamos a pedir que crees tu propia clave." : "Si no la recordás, tocá «¿Olvidaste tu clave?» en la pantalla de ingreso y te mandamos un link para crear una nueva."}</p>
<div style="text-align:center;margin-top:16px"><a href="${esc(login)}" style="display:inline-block;background:${color};color:#ffffff;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Entrar al campus</a></div>
<p style="margin:14px 0 0;font-size:13px;color:#5d574b;line-height:1.6"><b>Cómo empezar:</b><br>1. Tocá «Entrar al campus».<br>2. Escribí tu usuario y tu clave.<br>3. Empezá por la primera clase. Tu avance queda guardado.</p>
</div>`
    : st.status === "senia"
      ? `<div style="margin:20px 24px 6px;padding:16px;border-radius:14px;background:#faf7f1;border:1px solid #eadfca;font-size:14px;color:#3a352c;line-height:1.55">Tu lugar en <b>${cur}</b> ya está reservado. Cuando completes el pago te mandamos por mail tus datos para entrar al campus.
<div style="text-align:center;margin-top:14px"><a href="${esc(`${base}#/academia`)}" style="display:inline-block;background:${color};color:#ffffff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:14px">Ver mi inscripción</a></div></div>`
      : "";

  const title = !pays.length
    ? "ya podés entrar a tu curso"
    : st.status === "senia" && !access
      ? "recibimos tu seña"
      : isCuota
        ? "recibimos tu cuota"
        : access
          ? "recibimos tu pago y ya podés entrar"
          : "recibimos tu pago";
  const intro = !pays.length
    ? `Te damos la bienvenida a <b>${cur}</b>. Abajo tenés tus datos para entrar al campus de ${esc(name)}.`
    : access
      ? `Gracias por sumarte a <b>${cur}</b>. Abajo tenés tu comprobante y tus datos para entrar al campus.`
      : `Gracias por sumarte a <b>${cur}</b>. Abajo tenés tu comprobante.`;
  const html = `<div style="background:#f3efe7;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e6dfd2">
<div style="background:#14110d;padding:22px;text-align:center">${logo ? `<img src="${esc(logo)}" alt="${esc(name)}" height="60" style="height:60px;width:auto;display:block;margin:0 auto">` : `<b style="color:#fff;font-size:20px">${esc(name)}</b>`}
<p style="margin:10px 0 0;color:#d8cdb8;font-size:12px;letter-spacing:2px;text-transform:uppercase">Academia ${esc(name)}</p></div>
<div style="padding:24px 24px 4px">
<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#1d1a15">${first ? `¡Hola ${esc(first)}! ` : "¡Hola! "}${title.charAt(0).toUpperCase() + title.slice(1)}</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#4a443a">${intro}</p>
</div>
${receipt}
${accessHtml}
<div style="padding:18px 24px 24px;text-align:center;font-size:13px;color:#7a7365;line-height:1.6">
${wa ? `¿Tenés alguna duda? Escribinos por <a href="https://wa.me/${wa}" style="color:${color};font-weight:bold">WhatsApp</a> y te ayudamos.<br>` : ""}Guardá este mail${access ? ": tiene tus datos de ingreso" : ""}.
</div></div>
<p style="text-align:center;font-size:11px;color:#a59d8e;margin:14px 0 0">${esc(name)} · Plataforma Multi Mats</p></div>`;

  const subject = !pays.length
    ? `Tu acceso a ${course?.t ?? "tu curso"} · ${name}`
    : st.status === "senia" && !access
      ? `Recibimos tu seña · ${course?.t ?? "Curso"} · ${name}`
      : isCuota
        ? `Recibimos tu cuota · ${course?.t ?? "Curso"} · ${name}`
        : access
          ? `Pago recibido y acceso al campus · ${course?.t ?? "Curso"} · ${name}`
          : `Pago recibido · ${course?.t ?? "Curso"} · ${name}`;
  // Cuenta el mail en el cupo diario de Brevo (si la base todavía no tiene el contador, sale igual).
  await sb.rpc("mail_take", { p_kind: "aca_acceso", p_prio: true });
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: sender, name: `Academia ${name}`.slice(0, 60) },
      to: [{ email: String(st.email).toLowerCase(), name: String(st.name ?? "").slice(0, 60) }],
      subject: subject.slice(0, 150),
      htmlContent: html,
    }),
  }).catch(() => null);
  if (!res?.ok) {
    console.log("brevo_fail", sid, res?.status, await res?.text().catch(() => ""));
    // Vuelve a la cola con su clave: el cron mats-aca-mail-retry lo reintenta en 5 minutos.
    await sb.rpc("aca_mail_fail", { p_ids: list.map((r) => r.id), p_pass: pass || null });
  }
  return Response.json({ ok: !!res?.ok, sent: list.length });
});
