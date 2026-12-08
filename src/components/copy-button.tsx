"use client";

import { IconShare } from "./icons";

import { useState } from "react";
import { IconCheck, IconCopy } from "./icons";

export function CopyButton({ value, compact }: { value: string; compact?: boolean }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
      className={`muted flex shrink-0 items-center gap-2 rounded-xl border border-[rgba(212,175,106,.22)] px-3 text-sm ${compact ? "py-1" : "py-1.5"}`}
    >
      {ok ? <IconCheck size={18} /> : <IconCopy size={18} />} {ok ? "Copiado" : "Copiar"}
    </button>
  );
}

export function ShareButton({ url, title, className = "chip flex items-center gap-2" }: { url?: string; title: string; className?: string }) {
  return (
    <button
      onClick={() => {
        const u = url ? new URL(url, location.href).href : location.href;
        if (navigator.share) navigator.share({ title, url: u }).catch(() => {});
        else navigator.clipboard.writeText(u);
      }}
      className={className}
    >
      <IconShare size={18} /> Compartir
    </button>
  );
}
