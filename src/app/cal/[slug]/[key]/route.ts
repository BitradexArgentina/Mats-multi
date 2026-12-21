import { createClient } from "@/lib/supabase/server";

type Feed = { name: string; tz: string; bookings: { id: string; s: string; e: string; service: string; status: string; n?: string; te?: string; note?: string }[] };

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const LABEL: Record<string, string> = { pendiente: "⏳ ", reservado: "", completado: "✓ ", bloqueado: "🚫 " };

/** Feed privado de turnos para Google Calendar / Apple / Outlook (gratis). */
export async function GET(_req: Request, ctx: RouteContext<"/cal/[slug]/[key]">) {
  const { slug, key } = await ctx.params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("cal_feed", { p_slug: slug, p_key: key.replace(/\.ics$/, "") });
  if (!data) return new Response("No encontrado", { status: 404 });
  const f = data as unknown as Feed;
  const now = stamp(new Date().toISOString());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mats//Turnos//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(`Turnos ${f.name}`)}`,
    `X-WR-TIMEZONE:${f.tz}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    ...f.bookings.flatMap((b) => [
      "BEGIN:VEVENT",
      `UID:${b.id}@mats`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(b.s)}`,
      `DTEND:${stamp(b.e)}`,
      `SUMMARY:${esc(`${LABEL[b.status] ?? ""}${b.status === "bloqueado" ? b.note || "Bloqueado" : `${b.service}${b.n ? ` · ${b.n}` : ""}`}`)}`,
      ...(b.te ? [`DESCRIPTION:${esc(`WhatsApp: ${b.te}`)}`] : []),
      `STATUS:${b.status === "pendiente" ? "TENTATIVE" : "CONFIRMED"}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return new Response(lines.join("\r\n"), {
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=300" },
  });
}
