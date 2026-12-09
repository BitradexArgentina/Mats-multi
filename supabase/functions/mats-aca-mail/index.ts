// Mail de la academia: comprobante de cada pago (seña, cuota, saldo o total) y accesos al campus.
// Lo llama la base (aca_mail_queue) con la clave secreta de los avisos. Espera unos segundos para juntar
// en UN solo mail el pago y el acceso de la misma inscripción, y lo manda con Brevo con la marca de la tienda.
import { createClient } from "jsr:@supabase/supabase-js@2";

const SITE = Deno.env.get("SITE_URL") ?? "https://mats-multi.matiaslaferrere12.workers.dev";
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
  if (!key || !sender) return Response.json({ ok: true, skip: "sin_brevo" });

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
    `<tr><td style="padding:7px 0;color:#6b6457;font-size:14px">${k}</td><td style="padding:7px 0;text-align:right;font-size:14px;color:#1d1a15;${strong ? "font-weight:bold" : ""}">${v}</td></tr>`;

  const receipt = pays.length
    ? `<div style="padding:4px 24px 8px">
<p style="margin:16px 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${color};font-weight:bold">Comprobante de pago</p>
<table role="presentation" width="100%" style="border-collapse:collapse;border-top:1px solid #e9e3d8;border-bottom:1px solid #e9e3d8">
${tr("N.º de comprobante", esc(`${ord}-${pays[pays.length - 1].id}`))}
${tr("Fecha", esc(when) + " h")}
${tr("Alumno/a", esc(st.name))}
${tr("Curso", esc(course?.t ?? "Curso"))}
${pays.map((p) => tr(esc(p.label ?? "Pago"), money(p.amount), true)).join("")}
${tr("Medio de pago", esc(via))}
${total > 0 ? tr("Total del curso", money(total)) : ""}
${total > 0 ? tr("Pagado hasta hoy", money(Math.min(paid, total))) : ""}
${total > 0 && left > 0 ? tr(s.mode === "cuotas" ? `Te quedan ${Math.max(cuotas - paidN, 0)} cuota(s)` : "Saldo pendiente", money(left), true) : ""}
</table>
<p style="margin:8px 0 0;font-size:11px;color:#9a9284">Comprobante interno de ${esc(name)}. No válido como factura.</p>
</div>`
    : "";

  const accessHtml = access
    ? `<div style="margin:18px 24px 6px;padding:18px;border-radius:14px;background:#faf7f1;border:1px solid #eadfca">
<p style="margin:0 0 10px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${color};font-weight:bold">Tu acceso al campus</p>
<table role="presentation" width="100%" style="border-collapse:collapse">
${tr("Usuario", esc(String(st.email).toLowerCase()), true)}
${tr("Clave", pass ? `<span style="font-family:Courier New,monospace;font-size:16px;letter-spacing:1px">${esc(pass)}</span>` : "La que ya usás", true)}
</table>
${pass ? `<p style="margin:10px 0 0;font-size:13px;color:#6b6457;line-height:1.5">Es una clave temporal: al entrar la primera vez te pedimos que elijas una propia.</p>` : `<p style="margin:10px 0 0;font-size:13px;color:#6b6457;line-height:1.5">¿No la recordás? En la pantalla de ingreso tocá «Olvidé mi contraseña».</p>`}
<div style="text-align:center;margin-top:16px"><a href="${esc(login)}" style="display:inline-block;background:${color};color:#fff;padding:13px 26px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Entrar al campus</a></div>
</div>`
    : st.status === "senia"
      ? `<div style="margin:18px 24px 6px;padding:16px;border-radius:14px;background:#faf7f1;border:1px solid #eadfca;font-size:14px;color:#3a352c;line-height:1.5">Tu lugar ya está reservado. El acceso al campus se habilita cuando completes el saldo; te lo mandamos por este mismo medio.
<div style="text-align:center;margin-top:14px"><a href="${esc(`${base}#/academia`)}" style="display:inline-block;background:${color};color:#fff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:14px">Ver mi inscripción</a></div></div>`
      : "";

  const title = access && !pays.length ? "Ya tenés tu acceso al campus" : st.status === "senia" && !access ? "Recibimos tu seña" : "Recibimos tu pago";
  const html = `<div style="background:#f3efe7;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e6dfd2">
<div style="background:#14110d;padding:22px;text-align:center">${logo ? `<img src="${esc(logo)}" alt="${esc(name)}" height="60" style="height:60px;width:auto;display:block;margin:0 auto">` : `<b style="color:#fff;font-size:20px">${esc(name)}</b>`}
<p style="margin:10px 0 0;color:#d8cdb8;font-size:12px;letter-spacing:2px;text-transform:uppercase">Academia ${esc(name)}</p></div>
<div style="padding:24px 24px 4px">
<h1 style="margin:0 0 8px;font-size:22px;color:#1d1a15">${first ? `¡Hola ${esc(first)}! ` : ""}${title}</h1>
<p style="margin:0;font-size:15px;line-height:1.55;color:#4a443a">Gracias por elegir <b>${esc(name)}</b> para formarte${course?.t ? ` en <b>${esc(course.t)}</b>` : ""}.</p>
</div>
${receipt}
${accessHtml}
<div style="padding:18px 24px 24px;text-align:center;font-size:13px;color:#7a7365;line-height:1.5">
${wa ? `¿Dudas? Escribinos por <a href="https://wa.me/${wa}" style="color:${color};font-weight:bold">WhatsApp</a>.<br>` : ""}Guardá este mail: tiene tu comprobante${access ? " y tus datos de ingreso" : ""}.
</div></div>
<p style="text-align:center;font-size:11px;color:#a59d8e;margin:14px 0 0">${esc(name)} · Hecho con Multi Mats</p></div>`;

  const subject = `${pays.length ? `${pays.map((p) => p.label).join(" + ")} recibida · ` : ""}${access ? "Tu acceso al campus · " : ""}Academia ${name}`
    .replace("Pago total recibida", "Pago recibido").replace(/Cuota (\d+ de \d+) recibida/, "Cuota $1 recibida").replace("Saldo recibida", "Saldo recibido").replace("Inscripción recibida", "Inscripción confirmada");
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
  if (!res?.ok) console.log("brevo_fail", sid, res?.status, await res?.text().catch(() => ""));
  return Response.json({ ok: !!res?.ok, sent: list.length });
});
