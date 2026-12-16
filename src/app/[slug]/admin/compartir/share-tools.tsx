"use client";

import { useState } from "react";
import { sharedKey } from "@/components/setup-progress";
import { Soc } from "@/components/icons";

/** Botones para copiar el link y los textos listos para Instagram y WhatsApp. */
export function ShareTools({ slug, url, texts }: { slug: string; url: string; texts: { label: string; text: string; icon?: "ig" | "wa" }[] }) {
  const [done, setDone] = useState<string | null>(null);
  const mark = () => localStorage.setItem(sharedKey(slug), "1");
  const copy = async (k: string, v: string) => {
    mark();
    await navigator.clipboard.writeText(v);
    setDone(k);
    setTimeout(() => setDone(null), 1600);
  };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => copy("link", url)} className="btn btn-primary !min-h-12">
          {done === "link" ? "✓ Link copiado" : "🔗 Copiar link"}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(texts[1]?.text ?? url)}`} target="_blank" onClick={mark} className="btn btn-outline !min-h-12">
          <Soc k="wa" size={22} /> Mandar por WhatsApp
        </a>
      </div>
      {texts.map((t) => (
        <div key={t.label} className="card space-y-2 !rounded-xl p-3">
          <div className="flex items-center justify-between gap-2">
            <b className="flex items-center gap-2 text-[14px]">{t.icon && <Soc k={t.icon} size={22} />}{t.label}</b>
            <button type="button" onClick={() => copy(t.label, t.text)} className="chip !h-9">
              {done === t.label ? "✓ Copiado" : "Copiar"}
            </button>
          </div>
          <p className="whitespace-pre-line text-[13px] text-[var(--soft)]">{t.text}</p>
        </div>
      ))}
    </div>
  );
}
