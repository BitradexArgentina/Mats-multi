"use client";

import { useState } from "react";
import {
  BACKGROUNDS,
  FONTS,
  PALETTES,
  bgOf,
  paletteOf,
  themeVars,
  type Opt,
} from "@/lib/themes";
import { MiniStore, type Zone } from "@/components/store-spot";

type Val = {
  palette: string;
  panelPalette: string;
  bg: string;
  font: string;
  theme: "dark" | "light";
};

/** Selector de estilo con desplegables (como Luciana) y vista previa en vivo de la tienda. */
export function ThemePicker({
  initial,
  name,
  legacy,
  free = true,
}: {
  initial: Partial<Val>;
  name: string;
  legacy?: string;
  free?: boolean;
}) {
  const [v, setV] = useState<Val>({
    palette: initial.palette ?? "",
    panelPalette: initial.panelPalette ?? "",
    bg: initial.bg ?? "negro",
    font: initial.font ?? "mats",
    theme: initial.theme ?? "dark",
  });
  const [open, setOpen] = useState<string | null>(null);
  const set = (k: keyof Val, x: string) => {
    setV((o) => ({ ...o, [k]: x }));
    setOpen(null);
  };
  const storeVars = themeVars(
    { accent: v.palette || undefined, bg: v.bg, font: v.font },
    legacy,
  );
  const panelC = v.panelPalette
    ? paletteOf(v.panelPalette).c
    : storeVars["--brand"];

  const row = (
    k: keyof Val,
    icon: string,
    title: string,
    list: Opt[],
    cur: Opt,
    dot: string,
    zone: Zone | null,
    where: string,
  ) => (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-[var(--hair)] p-3">
        {zone ? <MiniStore zone={zone} /> : <span className="grid h-[60px] w-[50px] shrink-0 place-items-center text-2xl">🛠️</span>}
        <span className="text-[12.5px] leading-snug text-[var(--soft)]">📍 {where}</span>
      </div>
      <button
        type="button"
        onClick={() => setOpen(open === k ? null : k)}
        className="flex w-full items-center gap-3 p-3 text-left"
      >
        <span
          className="h-12 w-12 shrink-0 rounded-full border-2 border-[var(--hair2)]"
          style={{ background: dot }}
        />
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">
            {icon} {title}
          </b>
          <span className="block truncate text-[12.5px] text-[var(--soft)]">
            Elegido: <b className="text-[var(--ink)]">{cur.label}</b> · tocá
            para ver las {list.length} opciones
          </span>
          <span className="mt-1.5 flex gap-1">
            {list.map((o) => (
              <i
                key={o.key}
                className="h-4 w-4 rounded-full border border-black/40"
                style={{ background: o.c }}
              />
            ))}
          </span>
        </span>
        <span className="text-[var(--soft)]">{open === k ? "▴" : "▾"}</span>
      </button>
      {open === k && (
        <ul className="grid grid-cols-2 gap-2 border-t border-[var(--hair)] p-3">
          {list.map((o) => (
            <li key={o.key}>
              <button
                type="button"
                onClick={() => set(k, o.key)}
                className={`flex w-full items-center gap-2 rounded-xl border p-2 text-left text-[12.5px] ${cur.key === o.key ? "border-[var(--pk)]" : "border-[var(--hair)]"}`}
              >
                <i
                  className="h-6 w-6 shrink-0 rounded-full"
                  style={{ background: o.c }}
                />
                {o.label}
              </button>
            </li>
          ))}
          {free && (
            <li className="col-span-2">
              <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--gold-line)] p-2 text-[12.5px]">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(cur.c) ? cur.c : "#d4aa55"}
                  onChange={(e) =>
                    setV((o) => ({ ...o, [k]: e.target.value.toLowerCase() }))
                  }
                  className="h-7 w-9 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                🎨 Elegir cualquier otro color
                {/^#/.test(cur.key) ? ` · ${cur.key}` : ""}
              </label>
            </li>
          )}
        </ul>
      )}
    </div>
  );

  const palOpts: Opt[] = PALETTES;
  const fontCur = FONTS.find((f) => f.key === v.font) ?? FONTS[0];
  return (
    <div className="space-y-3">
      
      {row(
        "palette",
        "🛍️",
        "Colores de la tienda online",
        palOpts,
        paletteOf(v.palette),
        storeVars["--brand"],
        "colors",
        "El color de los botones, los precios y los detalles de tu tienda.",
      )}
      {row(
        "panelPalette",
        "🎨",
        "Colores de tu panel",
        palOpts,
        v.panelPalette
          ? paletteOf(v.panelPalette)
          : { key: "", label: "Igual que la tienda", c: panelC },
        panelC,
        null,
        "Solo en TU panel (donde estás ahora). Tus clientas no lo ven.",
      )}
      {row(
        "bg",
        "🖤",
        "Color de fondo de la tienda",
        BACKGROUNDS,
        bgOf(v.bg),
        bgOf(v.bg).c,
        "bg",
        "El color de atrás de toda la tienda.",
      )}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[var(--hair)] p-3">
          <MiniStore zone="font" />
          <span className="text-[12.5px] leading-snug text-[var(--soft)]">📍 El tipo de letra de los títulos y de los nombres de tus servicios.</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(open === "font" ? null : "font")}
          className="flex w-full items-center gap-3 p-3 text-left"
        >
          <span
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-[var(--hair2)] text-[22px]"
            style={{ fontFamily: fontCur.title }}
          >
            Aa
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-[15px]">✒️ Tipografía</b>
            <span className="block truncate text-[12.5px] text-[var(--soft)]">
              Elegida: <b className="text-[var(--ink)]">{fontCur.label}</b> ·
              tocá para ver las {FONTS.length}
            </span>
          </span>
          <span className="text-[var(--soft)]">
            {open === "font" ? "▴" : "▾"}
          </span>
        </button>
        {open === "font" && (
          <ul className="space-y-2 border-t border-[var(--hair)] p-3">
            {FONTS.map((f) => (
              <li key={f.key}>
                <button
                  type="button"
                  onClick={() => set("font", f.key)}
                  className={`w-full rounded-xl border p-2.5 text-left ${v.font === f.key ? "border-[var(--pk)]" : "border-[var(--hair)]"}`}
                >
                  <span
                    className="block text-[22px] leading-tight"
                    style={{ fontFamily: f.title }}
                  >
                    Belleza que se nota
                  </span>
                  <span
                    className="text-[12px] text-[var(--soft)]"
                    style={{ fontFamily: f.head }}
                  >
                    {f.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span className="muted">Modo</span>
        <select
          value={v.theme}
          onChange={(e) =>
            setV((o) => ({
              ...o,
              theme: e.target.value === "light" ? "light" : "dark",
            }))
          }
          className="rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2 text-[var(--ink)]"
        >
          <option value="dark">Oscuro (original)</option>
          <option value="light">Claro</option>
        </select>
      </label>
      <button
        type="button"
        onClick={() =>
          setV({
            palette: "mats",
            panelPalette: "",
            bg: "negro",
            font: "mats",
            theme: "dark",
          })
        }
        className="text-[12.5px] text-[var(--soft)] underline underline-offset-2"
      >
        Volver al estilo original de Multi Mats
      </button>

      {/* Vista previa en vivo: así se ve tu tienda con lo elegido (se guarda al tocar Guardar). */}
      <p className="eyebrow pt-1">Vista previa de tu tienda</p>
      <div
        style={storeVars as React.CSSProperties}
        className={`store repaint overflow-hidden rounded-2xl border border-[var(--hair2)] p-4 ${v.theme === "light" ? "light" : ""}`}
      >
        <p className="text-[11px] uppercase tracking-[.25em] text-[var(--pk)]">
          Bienvenida
        </p>
        <h3 className="title-grad text-[28px] leading-tight">{name}</h3>
        <div className="card mt-3 flex items-center justify-between gap-3 p-3">
          <span>
            <b className="font-head block text-[15px]">Lifting de pestañas</b>
            <small className="muted">60 min</small>
          </span>
          <b className="price text-[18px]">$18.000</b>
        </div>
        <span className="mt-3 flex h-11 items-center justify-center rounded-full [background:var(--metal)] text-[14px] font-semibold text-[#17130b]">
          Reservar turno
        </span>
      </div>
      <p className="eyebrow pt-1">Vista previa de tu panel</p>
      <div
        style={{ "--brand": panelC } as React.CSSProperties}
        className="repaint flex gap-2 rounded-2xl border border-[var(--hair2)] bg-[#090807] p-3"
      >
        {["Inicio", "Turnos", "Marca"].map((x, i) => (
          <span
            key={x}
            className={`flex-1 rounded-xl border py-2 text-center text-[12.5px] ${i === 0 ? "border-[var(--pk)] text-[var(--pk)]" : "border-[var(--hair)] text-[var(--soft)]"}`}
          >
            {x}
          </span>
        ))}
      </div>

      <input type="hidden" name="palette" value={v.palette} />
      <input type="hidden" name="panelPalette" value={v.panelPalette} />
      <input type="hidden" name="bg" value={v.bg} />
      <input type="hidden" name="font" value={v.font} />
      <input type="hidden" name="theme" value={v.theme} />
    </div>
  );
}
