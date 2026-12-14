"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { shrink } from "@/components/image-upload";
import { createClient } from "@/lib/supabase/client";

type It = { id: string; name: string; n: number };
type Up = { url: string; name: string; to: string };

/** Sube muchas fotos de una vez (achicadas a WebP en el navegador) y deja elegir a qué servicio va cada una. */
export function BatchPhotos({ businessId, items, action, preset = [] }: { businessId: string; items: It[]; action: (f: FormData) => Promise<void>; preset?: string[] }) {
  // Fotos que ya mandó el cliente en su pedido de armado: aparecen listas para asignar.
  const [ups, setUps] = useState<Up[]>(() => preset.map((url) => ({ url, name: url.split("/").pop() ?? "", to: "" })));
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // Sugerencia: si el nombre del archivo se parece al del servicio, ya queda elegido.
  const guess = (file: string) => {
    const f = file.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return items.find((i) => i.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(" ").filter((w) => w.length > 3).some((w) => f.includes(w)))?.id ?? "";
  };

  async function onFiles(list: FileList | null) {
    const files = [...(list ?? [])].slice(0, 30);
    if (!files.length) return;
    setErr("");
    setBusy(files.length);
    const sb = createClient();
    for (const f of files) {
      try {
        const blob = await shrink(f, 1080);
        const path = `${businessId}/items/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.webp`;
        const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
        if (error) throw error;
        const url = sb.storage.from("media").getPublicUrl(path).data.publicUrl;
        setUps((u) => [...u, { url, name: f.name, to: guess(f.name) }]);
      } catch {
        setErr("Alguna foto no se pudo subir. Probá de nuevo con esa.");
      }
      setBusy((n) => n - 1);
    }
    if (input.current) input.current.value = "";
  }

  if (!items.length) return <p className="muted text-[13px]">Primero cargá servicios (plantilla o lista) y después subí las fotos.</p>;

  return (
    <form action={action} className="space-y-3">
      <button type="button" onClick={() => input.current?.click()} disabled={busy > 0} className="btn btn-outline !min-h-11">
        {busy > 0 ? `Subiendo… faltan ${busy}` : ups.length ? "➕ Subir más fotos" : "📷 Elegir fotos (hasta 30 de una vez)"}
      </button>
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
      {err && <p className="text-[13px] text-red-300">{err}</p>}
      {ups.length > 0 && (
        <>
          <ul className="grid gap-2 sm:grid-cols-2">
            {ups.map((u, i) => (
              <li key={u.url} className="flex items-center gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2">
                <img src={u.url} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                <input type="hidden" name="url" value={u.url} />
                <select
                  name="to"
                  value={u.to}
                  onChange={(e) => setUps((all) => all.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))}
                  className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--s1)] p-2 text-[13px] text-[var(--ink)]"
                >
                  <option value="">¿A qué servicio va?</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                      {it.n ? ` (${it.n} foto${it.n === 1 ? "" : "s"})` : ""}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <button disabled={busy > 0} className="btn btn-primary !min-h-11">
            Guardar fotos en sus servicios ({ups.filter((u) => u.to).length})
          </button>
        </>
      )}
    </form>
  );
}
