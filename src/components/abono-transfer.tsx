"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { MatsBank } from "@/types/db";
import { waPhone } from "@/lib/whatsapp";

/**
 * Pagar el plan por transferencia: datos de Mats + comprobante obligatorio. Mats lo aprueba desde su panel.
 * Los importes ya salen con el descuento por transferencia (tpct %), igual que los calcula la base.
 * change: paga un cambio de plan o un adicional (month = diferencia sin descuento; no hay opción anual).
 */
export function AbonoTransfer({ businessId, bank, month, year: yearIn, months, wa, name, slug, tpct = 0, change = false, startOpen = false, label = "Pagar por transferencia" }: { businessId: string; bank: MatsBank; month: number; year: number | null; months: number; wa: string; name: string; slug: string; tpct?: number; change?: boolean; startOpen?: boolean; label?: string }) {
  const [open, setOpen] = useState(startOpen);
  const [y, setY] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [url, setUrl] = useState("");
  const off = (n: number) => (tpct > 0 ? Math.round((n * (100 - tpct)) / 100) : n);
  const year = change ? null : yearIn;
  const total = off(y && year ? year : month);
  if (!bank.alias && !bank.cbu) return null;
  if (url)
    return (
      <div className="card space-y-2 p-3 text-sm">
        <b className="block">✓ Comprobante enviado</b>
        <p className="muted text-[13px]">{change ? "Apenas aprobamos la transferencia, el cambio queda activo." : "Apenas aprobamos la transferencia, tu plan queda activo."}</p>
        {wa && (
          <a
            className="btn btn-outline !min-h-11"
            target="_blank"
            rel="noreferrer"
            href={`https://wa.me/${waPhone(wa)}?text=${encodeURIComponent(`Hola Mats! Pagué el plan de ${name} (/${slug}) por transferencia: ${formatPrice(total, "ARS")} (${change ? "cambio de plan" : y ? "1 año" : "1 mes"}).\nComprobante: ${url}`)}`}
          >
            Avisar por WhatsApp
          </a>
        )}
      </div>
    );
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-outline !min-h-11">
        {label}
        {tpct > 0 ? ` · ${tpct}% menos` : ""}
      </button>
    );
  return (
    <div className="card space-y-3 p-3 text-sm">
      {year && (
        <div className="grid grid-cols-2 gap-2">
          {[false, true].map((v) => (
            <button type="button" key={String(v)} onClick={() => setY(v)} className={`rounded-xl border p-2 text-left ${y === v ? "border-[var(--pk)] bg-[var(--s1)]" : "border-[var(--line)]"}`}>
              <b className="block text-[13px]">{v ? "1 año" : "1 mes"}</b>
              <small className="muted">{formatPrice(off(v ? year : month), "ARS")}{v && months < 12 ? ` · ${12 - months} gratis` : ""}</small>
            </button>
          ))}
        </div>
      )}
      <div className="space-y-1.5">
        {(
          [
            ["Alias", bank.alias],
            ["CBU / CVU", bank.cbu],
            ["Titular", bank.titular],
            ["Banco", bank.banco],
            ["CUIT", bank.cuit],
          ] as const
        )
          .filter(([, v]) => v)
          .map(([t, v]) => (
            <div key={t} className="flex justify-between gap-3">
              <span className="muted">{t}</span>
              <button type="button" onClick={() => navigator.clipboard?.writeText(String(v))} className="truncate font-semibold">
                {v} <span className="text-[11px] text-[var(--pk)]">copiar</span>
              </button>
            </div>
          ))}
        <p className="muted text-[12.5px]">
          Transferí exactamente <b className="text-[var(--ink)]">{formatPrice(total, "ARS")}</b>
          {tpct > 0 ? ` (ya tiene ${tpct}% de descuento por transferencia)` : ""}.
        </p>
      </div>
      <label className="block cursor-pointer rounded-xl border border-dashed border-[var(--line)] p-3 text-center">
        <b className="block">{file ? `✓ ${file.name}` : "Subí el comprobante (obligatorio)"}</b>
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      {err && <p className="text-[12.5px] text-red-300">{err}</p>}
      <button
        type="button"
        disabled={!file || busy}
        className="btn btn-primary !min-h-11 disabled:opacity-50"
        onClick={async () => {
          if (!file) return;
          if (file.size > 5_000_000) {
            setErr("La imagen pesa mucho. Mandá una captura de pantalla.");
            return;
          }
          setBusy(true);
          setErr("");
          const sb = createClient();
          const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
          const path = `${businessId}/abono/comprobante-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const up = await sb.storage.from("media").upload(path, file, { contentType: file.type });
          const r = up.error
            ? up
            : change
              ? await sb.rpc("abono_change_transfer", { p_business: businessId, p_path: path, p_note: "" })
              : await sb.rpc("abono_transfer", { p_business: businessId, p_path: path, p_year: y, p_note: "" });
          setBusy(false);
          if (r.error) {
            setErr(r.error.message.includes("DEMASIADOS") ? "Ya mandaste varios comprobantes hoy. Escribinos por WhatsApp." : "No se pudo enviar. Probá de nuevo.");
            return;
          }
          setUrl(sb.storage.from("media").getPublicUrl(path).data.publicUrl);
        }}
      >
        {busy ? "Enviando…" : "Enviar comprobante"}
      </button>
    </div>
  );
}
