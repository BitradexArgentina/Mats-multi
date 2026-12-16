// Mercado Pago automático de Multi Mats (Supabase Edge Function, gratis).
// 1) POST {action:"pay", token, back}: crea el cobro con la cuenta de MP de la tienda y devuelve el link.
// 2) Aviso de Mercado Pago (?biz=…): consulta el pago REAL con la clave de la tienda y, si está aprobado, confirma el turno.
// 3) POST {action:"abono", slug, back, period?:"year"}: cobro del abono (mes o año) con la cuenta de MP de Mats.
//    POST {action:"cambio", slug, back}: cobra la diferencia de una subida de plan o adicionales (businesses.chg).
//    Aviso (?abono=1): consulta el pago con la clave de Mats y suma los días a la tienda.
// 4) POST {action:"gift", slug, code, back}: cobro de una gift card con la cuenta de MP de la tienda.
//    El aviso llega por ?biz=… con referencia "gc:<id>" y la activa sola (gc_mp_paid).
// 5) POST {action:"curso", slug, sid, email, back}: cobro de un curso de la academia con la cuenta de MP de la tienda.
//    El monto lo calcula la base (aca_due). El aviso llega por ?biz=… con referencia "aca:<id>" y habilita el campus (aca_mp_paid).
import { createClient } from "jsr:@supabase/supabase-js@2";

const MP = "https://api.mercadopago.com";
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, GET, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "content-type": "application/json" } });
const UUID = /^[0-9a-f-]{36}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const url = new URL(req.url);
  const keyOf = async (biz: string) => (await sb.from("mp_keys").select("token").eq("business_id", biz).maybeSingle()).data?.token as string | undefined;

  const matsKey = async () => (await sb.from("platform_secrets").select("mp_token").eq("id", 1).maybeSingle()).data?.mp_token as string | undefined;
  const notice = async () => {
    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch { /* MP a veces manda solo query */ }
    const type = String(body.type ?? body.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
    const id = String((body.data as { id?: string })?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
    return { type, id };
  };

  try {
    // ---- Aviso de Mercado Pago por un abono ----
    if (url.searchParams.get("abono") === "1") {
      const { type, id } = await notice();
      if (type !== "payment" || !/^\d{3,30}$/.test(id)) return json({ ok: true, skip: true });
      const tok = await matsKey();
      if (!tok) return json({ ok: true, skip: "sin_clave" });
      const r = await fetch(`${MP}/v1/payments/${id}`, { headers: { authorization: `Bearer ${tok}` } });
      if (!r.ok) return json({ ok: false, mp: r.status }, 502);
      const p = await r.json();
      const ref = String(p.external_reference ?? "");
      // Referencia abono:<id> (mes), abono:<id>:y (año) o cambio:<id> (subida de plan / adicionales, diferencia prorrateada).
      const [kind = "", biz = "", per = ""] = ref.split(":");
      if (kind === "cambio" && p.status === "approved" && UUID.test(biz)) {
        const { data: res, error } = await sb.rpc("abono_change_paid", { p_biz: biz, p_payment: id, p_amount: Number(p.transaction_amount ?? 0) });
        if (error) return json({ ok: false, error: error.message }, 500);
        return json({ ok: true, result: res });
      }
      if (kind !== "abono" || p.status !== "approved" || !UUID.test(biz)) return json({ ok: true, status: p.status });
      const { data: res, error } = await sb.rpc("abono_paid", { p_biz: biz, p_payment: id, p_amount: Number(p.transaction_amount ?? 0), p_year: per === "y" });
      if (error) return json({ ok: false, error: error.message }, 500);
      return json({ ok: true, result: res });
    }

    // ---- Aviso de Mercado Pago ----
    const bizQ = url.searchParams.get("biz");
    if (bizQ) {
      if (!UUID.test(bizQ)) return json({ ok: false }, 400);
      const { type, id } = await notice();
      if (type !== "payment" || !/^\d{3,30}$/.test(id)) return json({ ok: true, skip: true });
      const tok = await keyOf(bizQ);
      if (!tok) return json({ ok: true, skip: "sin_clave" });
      const r = await fetch(`${MP}/v1/payments/${id}`, { headers: { authorization: `Bearer ${tok}` } });
      if (!r.ok) return json({ ok: false, mp: r.status }, 502);
      const p = await r.json();
      const ref = String(p.external_reference ?? "");
      if (p.status === "approved" && ref.startsWith("gc:") && UUID.test(ref.slice(3))) {
        const { data: g } = await sb.from("giftcards").select("id, business_id").eq("id", ref.slice(3)).maybeSingle();
        if (!g || g.business_id !== bizQ) return json({ ok: true, skip: "otro_negocio" });
        const { data: res, error } = await sb.rpc("gc_mp_paid", { p_id: g.id, p_payment: id, p_amount: Number(p.transaction_amount ?? 0) });
        if (error) return json({ ok: false, error: error.message }, 500);
        return json({ ok: true, result: res });
      }
      if (p.status === "approved" && /^aca:\d{1,18}(:\d+)?$/.test(ref)) {
        const sid = Number(ref.split(":")[1]);
        const { data: a } = await sb.from("academia_students").select("id, business_id").eq("id", sid).maybeSingle();
        if (!a || a.business_id !== bizQ) return json({ ok: true, skip: "otro_negocio" });
        const { data: res, error } = await sb.rpc("aca_mp_paid", { p_student: sid, p_payment: id, p_amount: Number(p.transaction_amount ?? 0) });
        if (error) return json({ ok: false, error: error.message }, 500);
        return json({ ok: true, result: res });
      }
      if (p.status !== "approved" || !UUID.test(ref)) return json({ ok: true, status: p.status });
      const { data: o } = await sb.from("orders").select("id, business_id").eq("id", ref).maybeSingle();
      if (!o || o.business_id !== bizQ) return json({ ok: true, skip: "otro_negocio" });
      const { data: res, error } = await sb.rpc("mp_confirm", { p_order: ref, p_payment: id, p_amount: Number(p.transaction_amount ?? 0) });
      if (error) return json({ ok: false, error: error.message }, 500);
      if (res === "ok") {
        // Aviso push al equipo (si está configurado).
        const { data: cfg } = await sb.from("push_cfg").select("secret").eq("id", 1).maybeSingle();
        if (cfg?.secret)
          await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/mats-push`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-push-secret": cfg.secret, authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
            body: JSON.stringify({ kind: "order", order: ref }),
          }).catch(() => {});
      }
      return json({ ok: true, result: res });
    }

    const b = await req.json();

    // ---- Crear el cobro del abono mensual ----
    if (b?.action === "abono") {
      if (typeof b.slug !== "string" || !/^[a-z0-9-]{2,40}$/.test(b.slug)) return json({ error: "TIENDA_INVALIDA" }, 400);
      const [{ data: biz }, { data: cfg }, tok] = await Promise.all([
        sb.from("businesses").select("id, name").eq("slug", b.slug).maybeSingle(),
        sb.from("platform_cfg").select("price_month, plan_days, year_months").eq("id", 1).maybeSingle(),
        matsKey(),
      ]);
      if (!biz) return json({ error: "TIENDA_INVALIDA" }, 404);
      if (!tok || !cfg?.price_month) return json({ error: "ABONO_NO_CONFIGURADO" }, 409);
      const back = typeof b.back === "string" && /^https:\/\/[^\s]{4,300}$/.test(b.back) ? b.back : undefined;
      const day = new Date().toISOString().slice(0, 10);
      // Precio real de esta tienda (fundador / descuento de prueba) y si es por mes o por año.
      const year = b.period === "year";
      const { data: base } = await sb.rpc("abono_price", { p_biz: biz.id });
      const unit = Number(base ?? cfg.price_month) * (year ? Number(cfg.year_months ?? 10) : 1);
      const title = year ? `Multi Mats · 1 año · ${biz.name}` : `Multi Mats · ${cfg.plan_days ?? 30} días · ${biz.name}`;
      const r = await fetch(`${MP}/checkout/preferences`, {
        method: "POST",
        headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", "x-idempotency-key": `abono-${biz.id}-${day}-${unit}-${year ? "y" : "m"}` },
        body: JSON.stringify({
          items: [{ id: `abono-${biz.id}`, title: title.slice(0, 120), quantity: 1, unit_price: unit, currency_id: "ARS" }],
          external_reference: `abono:${biz.id}${year ? ":y" : ""}`,
          notification_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/mats-mp?abono=1`,
          statement_descriptor: "MULTI MATS",
          ...(back ? { back_urls: { success: back, pending: back, failure: back }, auto_return: "approved" } : {}),
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.init_point) return json({ error: "MP_ERROR", detail: j?.message ?? r.status }, 502);
      return json({ url: j.init_point });
    }

    // ---- Cobrar un cambio de plan o adicionales (la diferencia que calculó la base) ----
    if (b?.action === "cambio") {
      if (typeof b.slug !== "string" || !/^[a-z0-9-]{2,40}$/.test(b.slug)) return json({ error: "TIENDA_INVALIDA" }, 400);
      const [{ data: biz }, tok] = await Promise.all([sb.from("businesses").select("id, name, chg").eq("slug", b.slug).maybeSingle(), matsKey()]);
      if (!biz) return json({ error: "TIENDA_INVALIDA" }, 404);
      const unit = Number(biz.chg?.amount ?? 0);
      if (!tok || !(unit > 0)) return json({ error: "SIN_CAMBIO" }, 409);
      const back = typeof b.back === "string" && /^https:\/\/[^\s]{4,300}$/.test(b.back) ? b.back : undefined;
      const r = await fetch(`${MP}/checkout/preferences`, {
        method: "POST",
        headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", "x-idempotency-key": `cambio-${biz.id}-${String(biz.chg?.at ?? "")}-${unit}` },
        body: JSON.stringify({
          items: [{ id: `cambio-${biz.id}`, title: `Multi Mats · cambio de plan · ${biz.name}`.slice(0, 120), quantity: 1, unit_price: unit, currency_id: "ARS" }],
          external_reference: `cambio:${biz.id}`,
          notification_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/mats-mp?abono=1`,
          statement_descriptor: "MULTI MATS",
          ...(back ? { back_urls: { success: back, pending: back, failure: back }, auto_return: "approved" } : {}),
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.init_point) return json({ error: "MP_ERROR", detail: j?.message ?? r.status }, 502);
      return json({ url: j.init_point });
    }

    // ---- Crear el cobro de una gift card ----
    if (b?.action === "gift") {
      if (typeof b.slug !== "string" || !/^[a-z0-9-]{2,40}$/.test(b.slug)) return json({ error: "TIENDA_INVALIDA" }, 400);
      const code = String(b.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length < 6 || code.length > 20) return json({ error: "GIFT_INVALIDA" }, 400);
      const { data: biz } = await sb.from("businesses").select("id, name, payments").eq("slug", b.slug).maybeSingle();
      if (!biz) return json({ error: "TIENDA_INVALIDA" }, 404);
      const { data: g } = await sb.from("giftcards").select("id, code, status, charge, initial, to_name").eq("business_id", biz.id).eq("code", code).maybeSingle();
      if (!g) return json({ error: "GIFT_INVALIDA" }, 404);
      if (g.status !== "pendiente") return json({ error: "YA_PAGADO" }, 409);
      const tok = await keyOf(biz.id);
      if (!tok || !biz.payments?.mpauto) return json({ error: "MP_NO_CONFIGURADO" }, 409);
      const amount = Number(g.charge ?? g.initial);
      const back = typeof b.back === "string" && /^https:\/\/[^\s]{4,300}$/.test(b.back) ? b.back : undefined;
      const r = await fetch(`${MP}/checkout/preferences`, {
        method: "POST",
        headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", "x-idempotency-key": `gc-${g.id}-${amount}` },
        body: JSON.stringify({
          items: [{ id: g.id, title: `Gift card para ${g.to_name} · ${biz.name}`.slice(0, 120), quantity: 1, unit_price: amount, currency_id: "ARS" }],
          external_reference: `gc:${g.id}`,
          notification_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/mats-mp?biz=${biz.id}`,
          statement_descriptor: biz.name.slice(0, 22),
          ...(back ? { back_urls: { success: back, pending: back, failure: back }, auto_return: "approved" } : {}),
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.init_point) return json({ error: "MP_ERROR", detail: j?.message ?? r.status }, 502);
      return json({ url: j.init_point });
    }

    // ---- Crear el cobro de un curso de la academia ----
    if (b?.action === "curso") {
      if (typeof b.slug !== "string" || !/^[a-z0-9-]{2,40}$/.test(b.slug)) return json({ error: "TIENDA_INVALIDA" }, 400);
      const sid = Number(b.sid);
      if (!Number.isInteger(sid) || sid <= 0) return json({ error: "INSCRIPCION_INVALIDA" }, 400);
      const { data: biz } = await sb.from("businesses").select("id, name, payments").eq("slug", b.slug).maybeSingle();
      if (!biz) return json({ error: "TIENDA_INVALIDA" }, 404);
      const { data: a } = await sb.from("academia_students").select("id, business_id, email, course_id, status").eq("id", sid).maybeSingle();
      if (!a || a.business_id !== biz.id || String(a.email).toLowerCase() !== String(b.email ?? "").trim().toLowerCase()) return json({ error: "INSCRIPCION_INVALIDA" }, 404);
      const tok = await keyOf(biz.id);
      if (!tok || !biz.payments?.mpauto) return json({ error: "MP_NO_CONFIGURADO" }, 409);
      const { data: due } = await sb.rpc("aca_due", { p_student: sid });
      const amount = Number(due ?? 0);
      if (!(amount > 0)) return json({ error: "NADA_QUE_COBRAR" }, 409);
      const { data: cfg } = await sb.from("academia_cfg").select("val").eq("business_id", biz.id).eq("key", "state").maybeSingle();
      const course = ((cfg?.val?.courses ?? []) as { id: string; t?: string }[]).find((c) => c.id === a.course_id);
      const back = typeof b.back === "string" && /^https:\/\/[^\s]{4,300}$/.test(b.back) ? b.back : undefined;
      const r = await fetch(`${MP}/checkout/preferences`, {
        method: "POST",
        headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", "x-idempotency-key": `aca-${sid}-${a.status}-${amount}-${new Date().toISOString().slice(0, 10)}` },
        body: JSON.stringify({
          items: [{ id: `aca-${sid}`, title: `${course?.t ?? "Curso"} · ${biz.name}`.slice(0, 120), quantity: 1, unit_price: amount, currency_id: "ARS" }],
          external_reference: `aca:${sid}`,
          notification_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/mats-mp?biz=${biz.id}`,
          statement_descriptor: biz.name.slice(0, 22),
          ...(back ? { back_urls: { success: back, pending: back, failure: back }, auto_return: "approved" } : {}),
        }),
      });
      const j = await r.json();
      if (!r.ok || !j.init_point) return json({ error: "MP_ERROR", detail: j?.message ?? r.status }, 502);
      return json({ url: j.init_point });
    }

    // ---- Crear el cobro para un pedido ----
    if (b?.action !== "pay" || typeof b.token !== "string" || b.token.length < 10 || b.token.length > 100) return json({ error: "PEDIDO_INVALIDO" }, 400);
    const { data: o } = await sb.from("orders").select("id, no, business_id, due, pay, pay_status, customer").eq("access_token", b.token).maybeSingle();
    if (!o) return json({ error: "PEDIDO_INVALIDO" }, 404);
    if (o.pay_status === "pagado") return json({ error: "YA_PAGADO" }, 409);
    const { count } = await sb.from("bookings").select("id", { count: "exact", head: true }).eq("order_id", o.id).eq("status", "pendiente");
    const { count: all } = await sb.from("bookings").select("id", { count: "exact", head: true }).eq("order_id", o.id);
    if ((all ?? 0) > 0 && !count) return json({ error: "VENCIDO" }, 409);
    const { data: biz } = await sb.from("businesses").select("id, name, slug, payments").eq("id", o.business_id).single();
    const tok = await keyOf(o.business_id);
    if (!tok || !biz?.payments?.mpauto) return json({ error: "MP_NO_CONFIGURADO" }, 409);
    const back = typeof b.back === "string" && /^https:\/\/[^\s]{4,300}$/.test(b.back) ? b.back : undefined;
    const pref = {
      items: [{ id: o.id, title: `Reserva #${o.no} · ${biz.name}`.slice(0, 120), quantity: 1, unit_price: Number(o.due), currency_id: "ARS" }],
      external_reference: o.id,
      notification_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/mats-mp?biz=${o.business_id}`,
      statement_descriptor: biz.name.slice(0, 22),
      payer: o.customer?.em ? { email: String(o.customer.em).slice(0, 120) } : undefined,
      ...(back ? { back_urls: { success: back, pending: back, failure: back }, auto_return: "approved" } : {}),
    };
    const r = await fetch(`${MP}/checkout/preferences`, {
      method: "POST",
      headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", "x-idempotency-key": `${o.id}-${o.due}` },
      body: JSON.stringify(pref),
    });
    const j = await r.json();
    if (!r.ok || !j.init_point) return json({ error: "MP_ERROR", detail: j?.message ?? r.status }, 502);
    return json({ url: j.init_point });
  } catch (e) {
    return json({ error: "ERROR", detail: String(e).slice(0, 200) }, 500);
  }
});
