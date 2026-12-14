import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { formatPrice } from "@/lib/format";

type Row = Record<string, unknown>;
const TABLES = ["items", "staff", "bookings", "orders", "clients", "coupons", "giftcards", "waitlist", "reviews"] as const;

/** Copia de seguridad (solo el dueño, solo SU tienda).
 *  ?f=html (por defecto): documento ordenado para leer, imprimir o guardar como PDF (formato de Luciana Moyano Studio).
 *  ?f=json: archivo técnico completo para restaurar. */
export async function GET(req: Request, ctx: RouteContext<"/[slug]/admin/backup/archivo">) {
  const { slug } = await ctx.params;
  const { biz: full, supabase, owner, payOwner } = await requireMember(slug);
  // Los medios de pago solo van en la copia del dueño real (Mats no los ve).
  const biz = payOwner ? full : { ...full, payments: {} as typeof full.payments };
  if (!owner || !hasFeature(biz, "backups")) return new Response("No autorizado", { status: 403 });
  const all = async (table: (typeof TABLES)[number]) => {
    const out: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase.from(table).select("*").eq("business_id", biz.id).range(from, from + 999);
      out.push(...((data ?? []) as Row[]));
      if (!data || data.length < 1000) break;
    }
    return out;
  };
  const [items, staff, bookings, orders, clients, coupons, giftcards, waitlist, reviews] = await Promise.all(TABLES.map(all));
  const now = new Date();
  const stamp = now.toLocaleString("sv-SE", { timeZone: biz.tz || "America/Argentina/Buenos_Aires" }).slice(0, 16).replace(/[: ]/g, "-");
  const safe = biz.name.replace(/[\\/:*?"<>|]+/g, "").trim() || biz.slug;

  if (new URL(req.url).searchParams.get("f") === "json") {
    const body = JSON.stringify(
      { tienda: { slug: biz.slug, name: biz.name, brand: biz.brand, contact: biz.contact, payments: biz.payments, booking: biz.booking }, items, staff, bookings, orders, clients, coupons, giftcards, waitlist, reviews, fecha: now.toISOString() },
      null,
      2,
    );
    return new Response(body, {
      headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`Copia técnica ${safe} ${stamp}.json`)}` },
    });
  }

  const tz = biz.tz || "America/Argentina/Buenos_Aires";
  const es = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const $ = (n: unknown) => formatPrice(Number(n) || 0, biz.currency);
  const f = (t: unknown) => (t ? new Date(String(t)).toLocaleString("es-AR", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
  const d = (t: unknown) => (t ? new Date(String(t)).toLocaleDateString("es-AR", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
  const cap = (s: unknown) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : "—");
  const row = (l: string, v: unknown) => (v ? `<div class="r"><span>${es(l)}</span><b>${es(v)}</b></div>` : "");
  const tag = (ok: boolean, t: string) => `<i class="${ok ? "ok" : "no"}">${es(t)}</i>`;
  const cu = (c: unknown) => (c ?? {}) as { n?: string; a?: string; te?: string; em?: string; nota?: string };
  const nm = (c: unknown) => [cu(c).n, cu(c).a].filter(Boolean).join(" ") || "Cliente";
  const staffName = new Map(staff.map((s) => [String(s.id), String(s.name ?? "")]));
  const ct = biz.contact ?? {};
  const pay = (biz.payments ?? {}) as Record<string, unknown>;
  const by = (k: string) => (a: Row, b: Row) => String(b[k] ?? "").localeCompare(String(a[k] ?? ""));
  const nowMs = now.getTime();
  const next = bookings.filter((b) => Date.parse(String(b.starts_at)) >= nowMs && ["pendiente", "reservado"].includes(String(b.status))).sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
  const past = bookings.filter((b) => !next.includes(b) && b.status !== "bloqueado").sort(by("starts_at"));
  const paid = orders.filter((o) => o.pay_status === "pagado").reduce((s, o) => s + (Number(o.due) || 0), 0);
  const ST: Record<string, string> = { pendiente: "Esperando pago", reservado: "Reservado", completado: "Realizado", cancelado: "Cancelado", vencido: "Vencido", bloqueado: "Bloqueado" };

  const bk = (b: Row) => `<div class="c"><div class="t">${es(b.service)} <small>${f(b.starts_at)}</small></div><div class="g"><span>Cliente: <b>${es(nm(b.customer))}</b></span><span>Teléfono: <b>${es(cu(b.customer).te || "—")}</b></span>${b.staff_id ? `<span>Profesional: <b>${es(staffName.get(String(b.staff_id)) || "—")}</b></span>` : ""}<span>Precio: <b>${$(b.price)}</b></span><span>${tag(["reservado", "completado"].includes(String(b.status)), ST[String(b.status)] ?? cap(b.status))}${b.noshow ? " " + tag(false, "No vino") : ""}</span></div>${b.note ? `<div class="n">Nota: ${es(b.note)}</div>` : ""}</div>`;
  const svcs = items.length
    ? items
        .map(
          (i) =>
            `<div class="c"><div class="t">${es(i.name)}</div><div class="g"><span>Tipo: <b>${i.kind === "product" ? "Producto" : "Servicio"}</b></span>${i.category ? `<span>Categoría: <b>${es(i.category)}</b></span>` : ""}<span>Precio: <b>${$(i.price)}</b>${Number(i.old_price) > Number(i.price) ? ` <s>${$(i.old_price)}</s>` : ""}</span>${i.duration_min ? `<span>Duración: <b>${es(i.duration_min)} min</b></span>` : ""}${i.kind === "product" ? `<span>Stock: <b>${i.stock ?? "sin límite"}</b></span>` : ""}<span>${tag(i.active !== false, i.active === false ? "Oculto en la tienda" : "Visible en la tienda")}</span></div></div>`,
        )
        .join("")
    : "<p>No hay servicios cargados.</p>";
  const ords = orders.length
    ? orders
        .sort(by("created_at"))
        .map((o) => {
          const it = ((o.items as Row[] | null) ?? []).map((x) => `<li>${es(x.q ?? 1)} × ${es(x.n ?? x.name ?? "")} — ${$(Number(x.p ?? x.price ?? 0) * Number(x.q ?? 1))}</li>`).join("");
          return `<div class="c"><div class="t">Pedido N° ${es(o.no)} <small>${f(o.created_at)}</small></div><div class="g"><span>Cliente: <b>${es(nm(o.customer))}</b></span><span>Teléfono: <b>${es(cu(o.customer).te || "—")}</b></span>${cu(o.customer).em ? `<span>Email: <b>${es(cu(o.customer).em)}</b></span>` : ""}</div>${it ? `<ul>${it}</ul>` : ""}<div class="g"><span>Total: <b>${$(o.total)}</b></span><span>Pagó: <b>${$(o.due)}</b>${o.pay_mode === "sena" ? " (seña)" : ""}</span><span>Medio: <b>${o.pay === "mp" ? "Mercado Pago" : o.pay === "vip" ? "Sin seña" : "Transferencia"}</b></span>${Number(o.discount) > 0 ? `<span>Descuento: <b>${$(o.discount)}</b> ${es(o.code ?? "")}</span>` : ""}<span>${tag(o.pay_status === "pagado", o.pay_status === "pagado" ? "Pagado" : o.pay_status === "no_pago" ? "No pagó" : "Pendiente")}</span></div></div>`;
        })
        .join("")
    : "<p>Todavía no hay pedidos.</p>";
  const cls = clients.length
    ? clients
        .map((c) => `<div class="c"><div class="t">${es(c.name || c.phone)}</div><div class="g"><span>Teléfono: <b>${es(c.phone)}</b></span>${c.birthday ? `<span>Cumpleaños: <b>${es(String(c.birthday).slice(3, 5))}/${es(String(c.birthday).slice(0, 2))}</b></span>` : ""}</div>${c.notes ? `<div class="n">Notas: ${es(c.notes)}</div>` : ""}</div>`)
        .join("")
    : "<p>Todavía no hay fichas de clientes.</p>";
  const team = staff.length ? staff.map((s) => `<div class="c"><div class="t">${es(s.name)}</div><div class="g"><span>${tag(s.active !== false, s.active === false ? "Inactiva" : "Activa")}</span></div></div>`).join("") : "<p>—</p>";
  const gcs = giftcards.length
    ? giftcards.map((g) => `<div class="c"><div class="t">${es(g.code)} <small>${d(g.created_at)}</small></div><div class="g"><span>Para: <b>${es(g.to_name || "—")}</b></span><span>De: <b>${es(g.from_name || "—")}</b></span><span>Valor: <b>${$(g.initial)}</b></span><span>Saldo: <b>${$(g.balance)}</b></span>${g.until ? `<span>Vence: <b>${d(g.until)}</b></span>` : ""}<span>${tag(Number(g.balance) > 0 && g.active !== false, cap(g.status ?? (Number(g.balance) > 0 ? "activa" : "usada")))}</span></div></div>`).join("")
    : "<p>No hay gift cards.</p>";
  const cps = coupons.length
    ? coupons.map((c) => `<div class="c"><div class="t">${es(c.code)}</div><div class="g"><span>Descuento: <b>${c.kind === "pct" ? `${es(c.value)}%` : $(c.value)}</b></span><span>Usos: <b>${es(c.uses ?? 0)}${c.max_uses ? ` de ${es(c.max_uses)}` : ""}</b></span>${c.until ? `<span>Hasta: <b>${d(c.until)}</b></span>` : ""}<span>${tag(c.active !== false, c.active === false ? "Apagado" : "Activo")}</span></div></div>`).join("")
    : "<p>No hay cupones.</p>";
  const wl = waitlist.length ? waitlist.map((w) => `<div class="c"><div class="t">${es(w.name)} <small>${d(w.created_at)}</small></div><div class="g"><span>WhatsApp: <b>${es(w.phone)}</b></span><span>Servicio: <b>${es(w.service || "—")}</b></span>${w.pref ? `<span>Prefiere: <b>${es(w.pref)}</b></span>` : ""}<span>${tag(w.status !== "esperando", cap(w.status))}</span></div></div>`).join("") : "<p>Nadie en lista de espera.</p>";
  const rv = reviews.length ? reviews.sort(by("created_at")).map((r) => `<div class="c"><div class="t">${"★".repeat(Number(r.rating) || 0)} <small>${es(r.name)} · ${d(r.created_at)}</small></div>${r.comment ? `<div class="n">${es(r.comment)}</div>` : ""}</div>`).join("") : "<p>Todavía no hay reseñas.</p>";
  const nav = [["negocio", "Negocio"], ["cobro", "Cobros"], ["servicios", "Servicios"], ["proximos", "Próximos turnos"], ["pedidos", "Pedidos"], ["clientas", "Clientes"], ["historial", "Historial"], ["equipo", "Equipo"], ["promos", "Gift cards y cupones"], ["espera", "Lista de espera"], ["resenas", "Reseñas"]];

  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Copia de seguridad — ${es(biz.name)}</title><style>
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#231c10;background:#f6f2ea}.w{max-width:860px;margin:auto;padding:18px 14px 50px}
header{background:linear-gradient(135deg,#14110b,#3b2f17);color:#fff;border-radius:18px;padding:20px;margin-bottom:16px;border:1px solid #c9a24f}header h1{margin:0 0 4px;font-size:24px}header p{margin:0;opacity:.85}
.res{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0}.res div{background:#fff;border-radius:14px;padding:12px;text-align:center;border:1px solid #e8dcc2}.res b{display:block;font-size:22px;color:#8a6a24}.res span{font-size:13px;color:#6f6450}
nav{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px}nav a{font-size:13px;padding:5px 11px;border-radius:99px;background:#fff;border:1px solid #e8dcc2;color:#5a4a26;text-decoration:none}
h2{font-size:19px;margin:26px 0 10px;padding-bottom:6px;border-bottom:3px solid #c9a24f;color:#2a2010}.c{background:#fff;border:1px solid #e8dcc2;border-radius:14px;padding:12px 14px;margin:0 0 10px;break-inside:avoid}.t{font-weight:700;font-size:17px}.t small{font-weight:400;color:#6f6450;font-size:13px;margin-left:6px}
.g{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:6px;font-size:15px}.n{font-size:14px;color:#6f6450;margin-top:6px}ul{margin:8px 0 6px;padding-left:20px}li{margin:2px 0}s{color:#9a8f7a;font-size:13px}
i{font-style:normal;font-weight:600;border-radius:99px;padding:1px 10px;font-size:13px}.ok{background:#dcf5e4;color:#14633a}.no{background:#ffe3e3;color:#a31212}.r{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #f0e7d4}.r span{color:#6f6450}.r b{text-align:right;word-break:break-word;overflow-wrap:anywhere}.box{background:#fff;border:1px solid #e8dcc2;border-radius:14px;padding:6px 14px}
.btn{display:inline-block;margin:10px 0 0;padding:10px 18px;border:0;border-radius:99px;background:linear-gradient(135deg,#e7c77d,#b98f3c);color:#1b1408;font:inherit;font-weight:700;cursor:pointer}.pie{margin-top:28px;font-size:13px;color:#6f6450;text-align:center}@media print{body{background:#fff}.btn,nav{display:none}header{color:#000;background:#fff;border:2px solid #2a2010}}</style></head><body><div class="w">
<header><h1>Copia de seguridad</h1><p>${es(biz.name)} · hecha el ${f(now)}</p><button class="btn" onclick="window.print()">Imprimir o guardar como PDF</button></header>
<div class="res"><div><b>${items.length}</b><span>servicios y productos</span></div><div><b>${next.length}</b><span>próximos turnos</span></div><div><b>${orders.length}</b><span>pedidos</span></div><div><b>${$(paid)}</b><span>cobrado en pedidos pagados</span></div><div><b>${clients.length}</b><span>fichas de clientes</span></div></div>
<nav>${nav.map(([k, l]) => `<a href="#${k}">${l}</a>`).join("")}</nav>
<h2 id="negocio">Datos del negocio</h2><div class="box">${row("Nombre", biz.name)}${row("Link de la tienda", `/${biz.slug}`)}${row("WhatsApp", ct.whatsapp)}${row("Dirección", ct.address)}${row("Instagram", ct.instagram)}${row("Facebook", ct.facebook)}${row("TikTok", ct.tiktok)}</div>
<h2 id="cobro">Datos de cobro</h2><div class="box">${row("Banco", pay.banco)}${row("Titular", pay.titular)}${row("Alias", pay.alias)}${row("CBU", pay.cbu)}${row("CVU", pay.cvu)}${row("Link de Mercado Pago", pay.mplink)}${row("Seña", biz.booking?.dep != null ? `${biz.booking.dep}%` : "")}</div>
<h2 id="servicios">Servicios y productos (${items.length})</h2>${svcs}
<h2 id="proximos">Próximos turnos (${next.length})</h2>${next.length ? next.map(bk).join("") : "<p>No hay turnos próximos.</p>"}
<h2 id="pedidos">Pedidos (${orders.length})</h2>${ords}
<h2 id="clientas">Fichas de clientes (${clients.length})</h2>${cls}
<h2 id="historial">Historial de turnos (${past.length})</h2>${past.length ? past.map(bk).join("") : "<p>Todavía no hay historial.</p>"}
<h2 id="equipo">Equipo (${staff.length})</h2>${team}
<h2 id="promos">Gift cards (${giftcards.length})</h2>${gcs}<h2>Cupones (${coupons.length})</h2>${cps}
<h2 id="espera">Lista de espera (${waitlist.length})</h2>${wl}
<h2 id="resenas">Reseñas (${reviews.length})</h2>${rv}
<p class="pie">Este documento es una copia de lectura de ${es(biz.name)}. Guardalo en un lugar seguro: contiene datos de tus clientes.</p></div></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`Copia de seguridad ${safe} ${stamp}.html`)}` },
  });
}
