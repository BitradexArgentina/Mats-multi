"use client";

import { useState } from "react";
import { IconCheck, IconCopy } from "./icons";

export function CopyButton({ value }: { value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
      className="muted flex shrink-0 items-center gap-2 rounded-xl border border-white/20 px-3 py-1.5 text-sm"
    >
      {ok ? <IconCheck size={18} /> : <IconCopy size={18} />} {ok ? "Copiado" : "Copiar"}
    </button>
  );
}

export function ShareButton({ url, title }: { url: string; title: string }) {
  return (
    <button
      onClick={() => (navigator.share ? navigator.share({ title, url }).catch(() => {}) : navigator.clipboard.writeText(url))}
      className="chip flex items-center gap-2"
    >
      Compartir
    </button>
  );
}
