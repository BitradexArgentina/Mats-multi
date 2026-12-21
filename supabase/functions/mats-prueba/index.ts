// Emails de la prueba gratis (Brevo), con la marca Multi Mats.
// 1) Bienvenida con los accesos: la base la pide al crear la tienda ({signup}). Si Brevo falla, vuelve a la cola
//    y el cron 'mats-aca-mail-retry' la reintenta.
// 2) Secuencia de venta (cron 'mats-prueba', 1 vez por día): d1, d3, d7 (mitad), d12 (faltan 3), fin, r1/r3/r7.
// 3) Tiendas Gratis sin uso: dos avisos y, si nadie vuelve, se pausan (idle_due / idle_pause). Nunca se borran solas.
//    Uno por tienda y por paso. Cada mail lleva los planes con nombre y precio del panel maestro.
import { createClient } from "jsr:@supabase/supabase-js@2";

// Dirección pública de Multi Mats (un SITE_URL viejo de workers.dev se ignora).
const ENV_SITE = Deno.env.get("SITE_URL") ?? "";
const SITE = ENV_SITE && !ENV_SITE.includes("workers.dev") ? ENV_SITE.replace(/\/$/, "") : "https://mats-multi.multimats.workers.dev";
const DAY = 864e5;
// Desde cuándo las tiendas nuevas tienen el asistente (igual que WIZ_FROM en src/lib/setup.ts).
const WIZ_FROM = "2026-12-14T20:00:00Z";
const GOLD = "#b8913f";
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const money = (n: number) => "$" + Math.round(n).toLocaleString("es-AR");

type Plan = { label?: string; price?: number; hint?: string; order?: number };
type Meta = Record<string, Plan>;

function step(created: string, until: string | null, now: number) {
  const since = (now - new Date(created).getTime()) / DAY;
  if (!until) return since >= 7 ? "d7" : since >= 3 ? "d3" : "d1";
  const left = (new Date(until).getTime() - now) / DAY;
  const total = (new Date(until).getTime() - new Date(created).getTime()) / DAY;
  if (left <= -7) return "r7";
  if (left <= -3) return "r3";
  if (left <= 0) return "r1";
  if (left <= 1) return "fin";
  if (left <= 3) return "d12";
  if (since >= Math.max(4, total / 2)) return "d7";
  if (since >= 2.5) return "d3";
  return "d1";
}

const shell = (body: string) => `<div style="background:#f3efe7;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:540px;margin:auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e6dfd2">
<div style="background:#14110d;padding:22px;text-align:center"><img src="${SITE}/brand/mats-logo-white.png" alt="Multi Mats" height="54" style="height:54px;width:auto;display:block;margin:0 auto"></div>
<div style="padding:26px 26px 8px;color:#2b2720;font-size:15px;line-height:1.65">${body}</div>
<div style="padding:14px 26px 24px;font-size:12px;color:#8a8273;line-height:1.6;border-top:1px solid #f0ebe1">¿Dudas? Respondé este mail y te contesto yo.<br>Maty · Multi Mats</div>
</div><p style="text-align:center;font-size:11px;color:#a59d8e;margin:14px 0 0">Multi Mats · Turnos, cobros y academia online con tu marca</p></div>`;
const h1 = (t: string) => `<h1 style="margin:0 0 12px;font-size:23px;line-height:1.3;color:#1d1a15">${t}</h1>`;
const p = (t: string) => `<p style="margin:0 0 12px">${t}</p>`;
const btn = (t: string, url: string) => `<div style="text-align:center;margin:20px 0 14px"><a href="${esc(url)}" style="display:inline-block;background:${GOLD};color:#ffffff;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px">${esc(t)}</a></div>`;
const list = (items: string[]) => `<table role="presentation" width="100%" style="border-collapse:collapse;margin:4px 0 14px">${items.map((t, i) => `<tr><td style="width:30px;vertical-align:top;padding:6px 0"><span style="display:inline-block;width:22px;height:22px;border-radius:11px;background:#f4ead6;color:${GOLD};font-weight:bold;font-size:12px;text-align:center;line-height:22px">${i + 1}</span></td><td style="padding:6px 0;font-size:14.5px">${t}</td></tr>`).join("")}</table>`;
const field = (k: string, v: string, mono = false) => `<div style="padding:10px 0;border-bottom:1px solid #eadfca"><div style="font-size:12px;color:#8a8273;margin-bottom:3px">${k}</div><div style="font-size:${mono ? "18px" : "16px"};font-weight:bold;color:#1d1a15;overflow-wrap:anywhere;${mono ? "font-family:Courier New,monospace;letter-spacing:1px" : ""}">${v}</div></div>`;

function plansBox(meta: Meta, tier: string, early: number) {
  const rows = Object.entries(meta).filter(([, v]) => v?.label && Number(v.price) > 0).sort((a, b) => (a[1].order ?? 9) - (b[1].order ?? 9));
  if (!rows.length) return "";
  return `<div style="margin:8px 0 16px;border:1px solid #eadfca;border-radius:14px;overflow:hidden">
<div style="background:#faf7f1;padding:10px 14px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${GOLD};font-weight:bold">Planes Multi Mats</div>
${rows.map(([k, v]) => {
    const pr = Number(v.price);
    const off = early > 0 ? Math.round(pr * (100 - early) / 100) : 0;
    const mine = k === tier;
    return `<div style="padding:12px 14px;border-top:1px solid #f0ebe1;${mine ? "background:#fffaf0" : ""}"><table role="presentation" width="100%"><tr><td style="vertical-align:top"><b style="font-size:15px;color:#1d1a15">${esc(v.label)}</b>${mine ? ` <span style="font-size:11px;color:${GOLD};font-weight:bold">· el que elegiste</span>` : ""}<div style="font-size:13px;color:#6b6457">${esc(v.hint ?? "")}</div></td><td style="text-align:right;vertical-align:top;white-space:nowrap;padding-left:10px">${off ? `<div style="font-size:12px;color:#9a9284;text-decoration:line-through">${money(pr)}</div><b style="font-size:16px;color:#1d1a15">${money(off)}</b>` : `<b style="font-size:16px;color:#1d1a15">${money(pr)}</b>`}<div style="font-size:11px;color:#9a9284">por mes</div></td></tr></table></div>`;
  }).join("")}
</div>`;
}

type Ctx = { name: string; slug: string; left: number; turnos: number; servicios: number; logo: boolean; early: number; grace: number; tier: string; meta: Meta; days: number; wiz: number | null; free: string };

function mail(k: string, c: Ctx) {
  const shop = `${SITE}/${c.slug}`;
  const panel = `${SITE}/${c.slug}/admin`;
  const plan = c.meta[c.tier]?.label ?? "tu plan";
  const left = Math.max(1, Math.ceil(c.left));
  const wins = c.turnos > 0 ? `Ya recibiste <b>${c.turnos} ${c.turnos === 1 ? "reserva" : "reservas"} online</b>. Eso es exactamente lo que pasa cuando la tienda está bien armada.` : "";
  const earlyTxt = c.early > 0 ? `Si lo activás antes de que termine la prueba, tenés <b>${c.early}% de descuento</b>.` : "";
  const todo = [
    c.servicios > 0 ? null : "Cargá tus servicios con precio y duración (Servicios).",
    c.logo ? null : "Subí tu logo y una foto de portada (Más · Marca).",
    "Cargá tu alias o tu Mercado Pago para cobrar la seña (Más · Cobros).",
    "Poné el link de tu tienda en la bio de Instagram y en tus estados.",
  ].filter(Boolean) as string[];
  // Asistente a medias: el mail empuja a terminarlo (es lo que deja la tienda lista para vender).
  const wizBox =
    c.wiz === null
      ? ""
      : p(`<b>Te falta poco:</b> ${c.wiz > 0 ? `vas por el paso ${Math.min(7, c.wiz + 1)} de 7 del asistente.` : "el asistente arma tu tienda en 30 minutos."} Rubro, logo, precios, horarios y cobro, todo en una pantalla por paso.`) +
        btn(c.wiz > 0 ? "Terminar mi tienda" : "Armar mi tienda ahora", `${panel}/empezar`);
  switch (k) {
    case "d1":
      if (wizBox)
        return { subject: `${c.name}: te falta 1 paso para recibir reservas`, html: shell(h1(`Tu tienda está casi lista`) +
          p(`Creaste <b>${esc(c.name)}</b> en Multi Mats. Terminá el asistente y queda lista para que te reserven y te paguen la seña sin escribirte.`) +
          wizBox + p(`Tu link para compartir: <a href="${esc(shop)}" style="color:${GOLD};font-weight:bold">${esc(shop.replace("https://", ""))}</a>`)) };
      return { subject: `${c.name}: 3 pasos para tu primera reserva`, html: shell(h1(`Tu tienda ya está online`) +
        p(`Felicitaciones, <b>${esc(c.name)}</b> ya tiene su tienda en Multi Mats. Así la dejás lista para que te reserven y te paguen la seña sin escribirte:`) +
        list(todo.slice(0, 3).map(esc)) + btn("Ir a mi panel", panel) +
        p(`Tu link para compartir: <a href="${esc(shop)}" style="color:${GOLD};font-weight:bold">${esc(shop.replace("https://", ""))}</a>`)) };
    case "d3":
      return { subject: `Cómo consiguen sus primeras reservas los negocios que más venden`, html: shell(h1(`El secreto está en el link`) + wizBox +
        p(`Los negocios que más reservas reciben en la primera semana hacen tres cosas simples:`) +
        list(["Ponen el link en la bio de Instagram con un texto como «Reservá tu turno acá».", "Lo mandan por WhatsApp a sus clientes de siempre: muchos prefieren reservar sin esperar respuesta.", "Imprimen el QR (Más · Compartir) y lo pegan en el espejo o la recepción."]) +
        (wins ? p(wins) : "") + btn("Compartir mi tienda", `${panel}/compartir`)) };
    case "d7":
      return { subject: `Mitad de tu prueba: lo que ya hace Multi Mats por ${c.name}`, html: shell(h1(`Vas por la mitad de tu prueba`) +
        p(`${wins || "Todavía no recibiste reservas online. Suele pasar cuando el link aún no se compartió: con publicarlo una vez en Instagram ya empiezan a llegar."}`) +
        p(`Mientras tanto, tu tienda trabaja sola: muestra tus servicios, toma la seña, confirma el turno y le recuerda a cada cliente. Sin comisiones por venta: lo que cobrás es 100% tuyo.`) +
        plansBox(c.meta, c.tier, 0) + btn("Ver mi panel", panel)) };
    case "d12":
      return { subject: `Te quedan ${left} días de prueba en ${c.name}`, html: shell(h1(`Te quedan ${left} días de prueba`) +
        p(`Para que tus clientes sigan reservando sin cortes, activá <b>${esc(plan)}</b> desde tu panel. Se paga con Mercado Pago en un minuto y no perdés nada de lo que cargaste.`) +
        (earlyTxt ? p(earlyTxt) : "") + plansBox(c.meta, c.tier, c.early) + btn("Activar mi plan", panel)) };
    case "fin":
      return { subject: `Hoy termina tu prueba gratis`, html: shell(h1(`Hoy es el último día de tu prueba`) +
        p(c.free || `Mañana tu tienda deja de recibir reservas. Si la activás hoy, todo sigue igual: tus servicios, tus clientes, tus turnos y tu link.`) +
        (earlyTxt ? p(earlyTxt) : "") + plansBox(c.meta, c.tier, c.early) + btn("Activar mi plan", panel)) };
    case "r1":
      return { subject: `${c.name} sigue abierta ${c.grace} días más`, html: shell(h1(`Te dejamos la tienda abierta unos días`) +
        p(`Tu prueba terminó, pero para que no pierdas reservas te damos <b>${c.grace} días de gracia</b>. Activá tu plan y sigue todo sin cortes.`) + (c.free ? p(c.free) : "") +
        plansBox(c.meta, c.tier, 0) + btn("Activar mi plan", panel)) };
    case "r3":
      return { subject: `${c.name} está en pausa (no se borró nada)`, html: shell(h1(`Tu tienda está en pausa`) +
        p(`Tus clientes ven el cartel de «no disponible», pero no se borró nada: servicios, fotos, clientes y reservas te esperan tal cual. Si la activás hoy, vuelve al instante.`) +
        btn("Reactivar mi tienda", panel)) };
    default:
      return { subject: `Te guardamos ${c.name} tal cual la dejaste`, html: shell(h1(`Tu tienda te espera`) +
        p(`Guardamos ${esc(c.name)} completa. Si querés, te ayudo a dejarla lista y a elegir el plan que mejor te sirve: respondé este mail o escribime por WhatsApp.`) +
        plansBox(c.meta, c.tier, 0) + btn("Reactivar mi tienda", panel)) };
  }
}

async function send(key: string, sender: string, to: string, subject: string, html: string) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { email: sender, name: "Multi Mats" }, to: [{ email: to }], replyTo: { email: sender }, subject: subject.slice(0, 150), htmlContent: html }),
  }).catch(() => null);
  if (!res?.ok) console.log("brevo_fail", to, res?.status, await res?.text().catch(() => ""));
  return !!res?.ok;
}

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfg } = await sb.from("push_cfg").select("secret").eq("id", 1).maybeSingle();
  if (!cfg?.secret || req.headers.get("x-push-secret") !== cfg.secret) return new Response("no", { status: 401 });
  const body = await req.json().catch(() => ({}));
  const [{ data: sec }, { data: pc }] = await Promise.all([
    sb.from("platform_secrets").select("brevo_key, brevo_sender").eq("id", 1).maybeSingle(),
    sb.from("platform_cfg").select("early_pct, grace_days, plan_meta, trial_days").eq("id", 1).maybeSingle(),
  ]);
  const key = Deno.env.get("BREVO_KEY") || sec?.brevo_key;
  const sender = Deno.env.get("BREVO_SENDER") || sec?.brevo_sender;
  const meta = (pc?.plan_meta ?? {}) as Meta;

  // 1) Bienvenida con accesos.
  if (body?.signup) {
    const { data: rows } = await sb.rpc("signup_mail_take", { p_id: body.signup });
    const r = (rows ?? [])[0];
    if (!r) return Response.json({ ok: true, skip: "nada" });
    const fail = async () => { await sb.rpc("signup_mail_fail", { p_id: body.signup, p_pass: r.pass }); };
    if (!key || !sender) { await fail(); return Response.json({ ok: false, skip: "sin_brevo" }); }
    const first = String(r.owner ?? "").trim().split(" ")[0];
    const login = `${SITE}/login?next=/${r.slug}/admin`;
    // days = 0: contrató un plan desde la página de ventas (no es prueba gratis).
    const bought = r.days === 0;
    const html = shell(h1(`${first ? `¡Hola ${esc(first)}! ` : ""}${bought ? "Gracias por elegir Multi Mats" : "Tu prueba gratis ya está activa"}`) +
      p(bought
        ? `Creamos <b>${esc(r.business)}</b> en Multi Mats. Si pagaste con Mercado Pago tu plan ya está activo; si fue por transferencia, se activa apenas revisamos el comprobante. Mientras tanto ya podés armar todo.`
        : `Creamos <b>${esc(r.business)}</b> en Multi Mats. Tenés <b>${r.days ?? 15} días gratis</b> para probar todo, sin tarjeta.`) +
      `<div style="margin:6px 0 16px;padding:16px 18px 18px;border-radius:14px;background:#faf7f1;border:1px solid #eadfca">
<p style="margin:0 0 4px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${GOLD};font-weight:bold">Tus datos para entrar</p>
${field("Usuario", esc(r.email))}${field("Clave", esc(r.pass), true)}${field("Tu tienda", `<a href="${esc(`${SITE}/${r.slug}`)}" style="color:#1d1a15">${esc(`${SITE}/${r.slug}`.replace("https://", ""))}</a>`)}
<p style="margin:12px 0 0;font-size:13px;color:#5d574b">Podés cambiar la clave cuando quieras desde Más · Mi cuenta.</p></div>` +
      btn("Entrar a mi panel", login) +
      p(`<b>Primeros pasos:</b>`) + list(["Entrá con tu usuario y tu clave.", "Cargá tus servicios, tu logo y tus datos de cobro.", "Compartí tu link y recibí tu primera reserva."]));
    // Cuenta el mail en el cupo diario de Brevo (si la base todavía no tiene el contador, sale igual).
    await sb.rpc("mail_take", { p_kind: "accesos", p_prio: true });
    const ok = await send(key, sender, r.email, `Tus accesos a Multi Mats · ${r.business}`, html);
    if (!ok) await fail();
    return Response.json({ ok });
  }

  // 2) Secuencia diaria.
  if (!key || !sender) return Response.json({ ok: true, skip: "sin_brevo" });
  const { data: rows, error } = await sb.rpc("trial_targets_v2");
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  const now = Date.now();
  let sent = 0;
  // Plan Gratis: a dónde va la tienda si no activa un plan (las de solo academia se pausan). Sin el plan, texto de siempre.
  const { data: g } = await sb.rpc("gratis_cfg");
  const freeTxt = g?.on
    ? `Si no activás un plan, tu tienda pasa sola al plan <b>${esc(g.label)}</b>, sin costo: ${g.max_turnos > 0 ? `hasta ${g.max_turnos} turnos por mes` : "turnos sin límite"} y ${g.max_items > 0 ? `${g.max_items} servicios` : "servicios sin límite"}. Los lugares son limitados. Con un plan pago seguís con todo lo que usaste en la prueba.`
    : "";
  for (const r of rows ?? []) {
    if (!r.email) continue;
    const k = step(r.created_at, r.active_until, now);
    if ((r.sent ?? []).includes(k)) continue;
    // ¿Dejó el asistente a medias? (solo tiendas creadas desde que existe el asistente).
    const { data: bz } = await sb.from("businesses").select("brand, created_at").eq("id", r.id).maybeSingle();
    const wz = (bz?.brand as { wz?: { s?: number; done?: boolean } } | null)?.wz;
    const wiz = bz && bz.created_at >= WIZ_FROM && !wz?.done ? Number(wz?.s ?? 0) : null;
    const c: Ctx = {
      name: r.name, slug: r.slug, turnos: r.turnos ?? 0, servicios: r.servicios ?? 0, logo: !!r.logo, grace: pc?.grace_days ?? 0,
      left: r.active_until ? (new Date(r.active_until).getTime() - now) / DAY : 99,
      early: ["d12", "fin"].includes(k) ? (pc?.early_pct ?? 0) : 0, tier: r.tier ?? "pro", meta, days: pc?.trial_days ?? 15, wiz, free: r.tier === "academia" ? "" : freeTxt,
    };
    // Mails de venta: solo si queda cupo en el día (los accesos, claves y recordatorios tienen prioridad).
    // Si no hay cupo, no se marca y sale mañana.
    const { data: can, error: ce } = await sb.rpc("mail_take", { p_kind: "prueba", p_prio: false });
    if (!ce && can === false) break;
    const m = mail(k, c);
    // Se marca antes de mandar: si Brevo falla, no se repite todos los días.
    const { error: dup } = await sb.from("trial_mails").insert({ business_id: r.id, step: k });
    if (dup) continue;
    if (await send(key, sender, r.email, m.subject, m.html)) sent++;
  }

  // 3) Tiendas Gratis sin uso. El aviso se marca solo si el mail salió: sin aviso nunca se pausa.
  let idle = 0;
  const { data: due } = await sb.rpc("idle_due");
  for (const r of due ?? []) {
    const { data: can, error: ce } = await sb.rpc("mail_take", { p_kind: "sin_uso", p_prio: false });
    if (!ce && can === false) break;
    const last = r.step === "idle2";
    const html = shell(h1(last ? `${esc(r.name)} se va a pausar` : `¿Seguimos con ${esc(r.name)}?`) +
      p(last
        ? `Hace ${r.days} días que tu tienda no tiene movimiento. Si nadie la usa, <b>en unos ${r.left_days} días se pausa</b> para dejarle el lugar a otro negocio. No se borra nada: podés reabrirla desde tu panel.`
        : `Hace ${r.days} días que no entrás a tu tienda ni recibís turnos. Tu plan es sin costo y sigue activo, pero las tiendas sin uso se pausan para dejar lugar a otras.`) +
      p(`<b>Para mantenerla abierta alcanza con entrar a tu panel.</b> Si te trabaste con algo, respondé este mail y te ayudo.`) +
      btn("Entrar a mi panel", `${SITE}/login?next=/${r.slug}/admin`));
    if (!(await send(key, sender, r.email, last ? `${r.name}: tu tienda se va a pausar por falta de uso` : `${r.name}: ¿seguís usando tu tienda?`, html))) continue;
    await sb.from("trial_mails").upsert({ business_id: r.id, step: r.step, sent_at: new Date().toISOString() });
    idle++;
  }
  const { data: off } = await sb.rpc("idle_pause");
  for (const r of off ?? []) {
    if (!r.email) continue;
    const { data: can, error: ce } = await sb.rpc("mail_take", { p_kind: "sin_uso", p_prio: false });
    if (!ce && can === false) break;
    await send(key, sender, r.email, `${r.name} quedó en pausa (no se borró nada)`, shell(h1(`Tu tienda quedó en pausa`) +
      p(`Pausamos <b>${esc(r.name)}</b> porque no tuvo uso. Tus servicios, fotos y clientes siguen guardados.`) +
      p(`Si querés volver, entrá a tu panel y tocá «Reabrir mi tienda».`) + btn("Reabrir mi tienda", `${SITE}/login?next=/${r.slug}/admin`)));
  }
  return Response.json({ ok: true, sent, total: rows?.length ?? 0, idle, paused: off?.length ?? 0 });
});
