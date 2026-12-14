// Recuperar contraseña con mail propio (Brevo, con la marca de la tienda).
// Manda un link que abre /restablecer en cualquier navegador (no depende de la configuración
// de URLs de Supabase) y además el código de 6 dígitos, para el ingreso de la academia.
// Nunca dice si el correo existe o no. Máximo 3 mails por correo por hora y 40 en total por hora.
import { createClient } from "jsr:@supabase/supabase-js@2";

// Dirección pública de Multi Mats (un SITE_URL viejo de workers.dev se ignora).
const ENV_SITE = Deno.env.get("SITE_URL") ?? "";
const SITE = ENV_SITE && !ENV_SITE.includes("workers.dev") ? ENV_SITE.replace(/\/$/, "") : "https://mats-multi.multimats.workers.dev";
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const hex = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : "#b8913f");
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS" };
const ok = () => Response.json({ ok: true }, { headers: CORS });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return new Response("no", { status: 405, headers: CORS });
  const body = await req.json().catch(() => ({}));
  const email = String(body?.email ?? "").trim().toLowerCase();
  const slug = String(body?.slug ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 60);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return Response.json({ ok: false, error: "email" }, { status: 400, headers: CORS });
  if (email.endsWith("@alumnos.multimats.app") || email.endsWith("@campus.mats.invalid")) return Response.json({ ok: false, error: "usuario" }, { status: 400, headers: CORS });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await sb.from("pw_resets").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since);
  if ((count ?? 0) >= 3) return ok();
  // Tope general: protege el cupo diario de mails aunque alguien pruebe con muchos correos distintos.
  const { count: all } = await sb.from("pw_resets").select("id", { count: "exact", head: true }).gte("created_at", since);
  if ((all ?? 0) >= 40) return ok();
  await sb.from("pw_resets").insert({ email, slug: slug || null });

  const { data: biz } = slug ? await sb.from("businesses").select("id, name, slug, brand").eq("slug", slug).maybeSingle() : { data: null };
  // Academia: cada academia tiene su propio usuario para ese email (accesos separados).
  // Si no es estudiante de esa academia, el mail sirve para la cuenta del panel (dueño).
  let target = email;
  let aca = !!biz && body?.aca !== false;
  if (aca && biz) {
    const { data: own } = await sb.rpc("aca_login", { p_business: biz.id, p_login: email });
    if (own) target = String(own);
    else aca = false;
  }
  const { data: link, error } = await sb.auth.admin.generateLink({ type: "recovery", email: target });
  const th = link?.properties?.hashed_token;
  const code = link?.properties?.email_otp ?? "";
  if (error || !th) return ok();

  const { data: sec } = await sb.from("platform_secrets").select("brevo_key, brevo_sender").eq("id", 1).maybeSingle();
  const key = Deno.env.get("BREVO_KEY") || sec?.brevo_key;
  const sender = Deno.env.get("BREVO_SENDER") || sec?.brevo_sender;
  if (!key || !sender) return ok();

  const name = String(biz?.name ?? "Multi Mats").trim();
  const abs = (u?: string) => (!u ? "" : u.startsWith("http") ? u : `${SITE}${u}`);
  const logo = biz ? abs(biz.brand?.logo) : `${SITE}/brand/mats-logo-white.png`;
  const color = hex(biz?.brand?.primary);
  const url = `${SITE}/restablecer?th=${encodeURIComponent(th)}${biz ? `&a=${encodeURIComponent(biz.slug)}${aca ? "&c=1" : ""}` : ""}`;
  const head = aca ? `Academia ${name}` : name;

  const html = `<div style="background:#f3efe7;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e6dfd2">
<div style="background:#14110d;padding:22px;text-align:center">${logo ? `<img src="${esc(logo)}" alt="${esc(name)}" height="60" style="height:60px;width:auto;display:block;margin:0 auto">` : `<b style="color:#fff;font-size:20px">${esc(name)}</b>`}
<p style="margin:10px 0 0;color:#d8cdb8;font-size:12px;letter-spacing:2px;text-transform:uppercase">${esc(head)}</p></div>
<div style="padding:24px 24px 6px">
<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#1d1a15">Creá tu clave nueva</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#4a443a">Pediste recuperar el acceso de <b>${esc(email)}</b>. Tocá el botón y elegí una clave nueva. En un minuto ya podés volver a entrar${aca ? " al campus" : ""}.</p>
<div style="text-align:center;margin:22px 0 8px"><a href="${esc(url)}" style="display:inline-block;background:${color};color:#ffffff;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">Crear mi clave nueva</a></div>
${code ? `<div style="margin:18px 0 4px;padding:14px;border-radius:14px;background:#faf7f1;border:1px solid #eadfca;text-align:center"><div style="font-size:12px;color:#8a8273;margin-bottom:4px">Si te pidieron un código, es este:</div><div style="font-size:26px;font-weight:bold;letter-spacing:6px;font-family:Courier New,monospace;color:#1d1a15">${esc(code)}</div></div>` : ""}
<p style="margin:14px 0 0;font-size:13px;color:#7a7365;line-height:1.6">El link sirve por 1 hora y una sola vez. Si no pediste esto, ignorá este mail: tu clave actual sigue igual.</p>
</div>
<div style="padding:16px 24px 22px;text-align:center;font-size:12px;color:#a59d8e">${esc(name)} · Plataforma Multi Mats</div>
</div></div>`;

  // Cuenta el mail en el cupo diario de Brevo (si la base todavía no tiene el contador, sale igual).
  await sb.rpc("mail_take", { p_kind: "clave", p_prio: true });
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: sender, name: head.slice(0, 60) },
      to: [{ email }],
      subject: `Creá tu clave nueva · ${head}`.slice(0, 150),
      htmlContent: html,
    }),
  }).catch(() => null);
  if (!res?.ok) console.log("brevo_fail", res?.status, await res?.text().catch(() => ""));
  return ok();
});
