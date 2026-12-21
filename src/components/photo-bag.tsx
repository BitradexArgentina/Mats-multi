"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { shrink } from "@/components/image-upload";
import { createClient } from "@/lib/supabase/client";

/** Varias fotos de una vez (achicadas a WebP en el navegador). Cada link queda en el formulario como `name`. */
export function PhotoBag({ businessId, folder, name, max = 20, defaultValue = [] }: { businessId: string; folder: string; name: string; max?: number; defaultValue?: string[] }) {
  const [urls, setUrls] = useState<string[]>(defaultValue.slice(0, max));
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function onFiles(list: FileList | null) {
    const files = [...(list ?? [])].slice(0, Math.max(0, max - urls.length));
    if (!files.length) return;
    setErr("");
    setBusy(files.length);
    const sb = createClient();
    for (const f of files) {
      try {
        const blob = await shrink(f, 1080);
        const path = `${businessId}/${folder}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.webp`;
        const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
        if (error) throw error;
        const url = sb.storage.from("media").getPublicUrl(path).data.publicUrl;
        setUrls((u) => [...u, url].slice(0, max));
      } catch {
        setErr("Alguna foto no se pudo subir. Probá de nuevo con esa.");
      }
      setBusy((n) => n - 1);
    }
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-2">
      {urls.map((u) => (
        <input key={u} type="hidden" name={name} value={u} />
      ))}
      {urls.length > 0 && (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {urls.map((u) => (
            <li key={u} className="relative">
              <img src={u} alt="" className="aspect-square w-full rounded-lg object-cover" />
              <button type="button" onClick={() => setUrls((all) => all.filter((x) => x !== u))} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-xs text-white" aria-label="Quitar">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {urls.length < max && (
        <button type="button" onClick={() => input.current?.click()} disabled={busy > 0} className="btn btn-outline !min-h-11">
          {busy > 0 ? `Subiendo… faltan ${busy}` : urls.length ? `➕ Sumar más fotos (${urls.length} de ${max})` : `📷 Elegir fotos (hasta ${max} de una vez)`}
        </button>
      )}
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
      {err && <p className="text-[13px] text-red-300">{err}</p>}
    </div>
  );
}
