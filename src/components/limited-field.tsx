"use client";

import { useState } from "react";

/** Campo de texto con máximo de caracteres y contador (para no romper el diseño de la tienda). */
export function LimitedField({
  label,
  name,
  max,
  defaultValue,
  placeholder,
  multiline,
}: {
  label: string;
  name: string;
  max: number;
  defaultValue?: string;
  placeholder?: string;
  multiline?: boolean;
}) {
  const [v, setV] = useState((defaultValue ?? "").slice(0, max));
  const cls =
    "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)] outline-none focus:border-[var(--pk)]";
  const left = max - v.length;
  return (
    <label className="block space-y-1 text-sm">
      <span className="flex justify-between gap-2">
        <span className="muted">{label}</span>
        <span className={`text-xs tabular-nums ${left <= 3 ? "text-[var(--pk)]" : "muted"}`}>
          {v.length}/{max}
        </span>
      </span>
      {multiline ? (
        <textarea name={name} value={v} maxLength={max} rows={3} placeholder={placeholder} onChange={(e) => setV(e.target.value)} className={cls} />
      ) : (
        <input name={name} value={v} maxLength={max} placeholder={placeholder} onChange={(e) => setV(e.target.value)} className={cls} />
      )}
    </label>
  );
}
