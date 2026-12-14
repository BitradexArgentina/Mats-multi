"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Achica la imagen en el navegador (máx. `max` px de lado) y la pasa a WebP. Mantiene transparencias. */
export async function shrink(file: File, max: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("img"))), "image/webp", 0.86));
}

/**
 * Campo de imagen del panel: botón "Subir foto" desde el celular o la compu.
 * La foto se guarda en Supabase Storage (carpeta del negocio) y el link queda en el formulario.
 */
export function ImageUpload({
  label,
  name,
  businessId,
  folder,
  defaultValue,
  max = 1600,
  wide = false,
}: {
  label: string;
  name: string;
  businessId: string;
  folder: string;
  defaultValue?: string | null;
  max?: number;
  wide?: boolean;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [state, setState] = useState<"idle" | "up" | "error">("idle");
  const input = useRef<HTMLInputElement>(null);

  async function onFile(f?: File) {
    if (!f) return;
    setState("up");
    try {
      const blob = await shrink(f, max);
      const path = `${businessId}/${folder}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.webp`;
      const sb = createClient();
      const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
      if (error) throw error;
      setValue(sb.storage.from("media").getPublicUrl(path).data.publicUrl);
      setState("idle");
    } catch {
      setState("error");
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5 text-sm">
      <span className="muted">{label}</span>
      <input type="hidden" name={name} value={value} />
      <div className="card flex items-center gap-3 p-2.5">
        <div className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-[var(--hair2)] bg-[var(--s2)] ${wide ? "h-14 w-28" : "h-16 w-16"}`}>
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <span className="muted text-[11px]">Sin foto</span>}
        </div>
        <div className="flex flex-1 flex-wrap gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={state === "up"} className="btn btn-primary !min-h-10 !w-auto !px-4 !text-[13px]">
            {state === "up" ? "Subiendo…" : value ? "Cambiar foto" : "Subir foto"}
          </button>
          {value && (
            <button type="button" onClick={() => setValue("")} className="btn btn-outline !min-h-10 !w-auto !px-4 !text-[13px]">
              Quitar
            </button>
          )}
        </div>
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      {state === "error" && <small className="block text-red-400">No se pudo subir. Probá con otra imagen (JPG o PNG).</small>}
    </div>
  );
}
