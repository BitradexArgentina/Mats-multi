"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** «¿Cómo te fue?»: el cliente deja estrellas y un comentario después de su turno (una vez por turno). */
export function ReviewForm({ token, id, bizName, service, start, done }: { token: string; id: string; bizName: string; service: string; start: number; done: number }) {
  const [stars, setStars] = useState(start);
  const [txt, setTxt] = useState("");
  const [st, setSt] = useState<"idle" | "busy" | "ok" | "err">(done ? "ok" : "idle");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(done);

  async function send() {
    if (!stars) return setErr("Tocá las estrellas para puntuar.");
    setSt("busy");
    setErr("");
    const { data, error } = await createClient().rpc("review_add", { p_token: token, p_booking: id, p_rating: stars, p_comment: txt });
    const r = data as { ok?: boolean; error?: string } | null;
    if (!error && r?.ok) {
      setSent(stars);
      return setSt("ok");
    }
    setSt("err");
    setErr(r?.error ?? "No se pudo guardar. Probá de nuevo.");
  }

  if (st === "ok")
    return (
      <div className="card space-y-1 border-emerald-400/40 p-4 text-center text-sm">
        <p className="text-[26px] leading-none text-[var(--pk)]">{"★".repeat(sent)}<span className="opacity-25">{"★".repeat(5 - sent)}</span></p>
        <b className="block text-[15px]">¡Gracias por tu opinión!</b>
        <span className="muted">{bizName} ya la puede ver.</span>
      </div>
    );

  return (
    <div className="card space-y-3 p-4 text-center text-sm">
      <b className="block text-[16px]">¿Cómo te fue con {service}?</b>
      <div className="flex justify-center gap-1" role="radiogroup" aria-label="Puntaje">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={`${n} estrella${n > 1 ? "s" : ""}`}
            onClick={() => setStars(n)}
            className={`text-[36px] leading-none transition ${n <= stars ? "text-[var(--pk)]" : "text-[var(--soft)] opacity-30"}`}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        value={txt}
        onChange={(e) => setTxt(e.target.value)}
        maxLength={600}
        rows={3}
        placeholder="Contá lo que más te gustó (opcional)"
        className="w-full rounded-xl border border-[var(--line)] bg-transparent p-3 text-[14px]"
      />
      <button type="button" onClick={send} disabled={st === "busy"} className="btn btn-primary !min-h-12">
        {st === "busy" ? "Enviando…" : "Enviar mi opinión"}
      </button>
      {err && <p className="text-xs text-red-300">{err}</p>}
      <p className="muted text-[11px]">Se publica con tu nombre y la inicial del apellido.</p>
    </div>
  );
}
