"use client";

import { useEffect, useState } from "react";
import { MUSIC_MAX, embedUrl, isMusicUrl, type MusicLink } from "@/lib/music";

const pickKey = (slug: string) => `mats-music-${slug}`;

/** Reproductor del inicio del panel: elegís una de tus playlists guardadas y se carga solo esa. */
export function Musica({ list, slug }: { list: MusicLink[]; slug: string }) {
  const [sel, setSel] = useState(0);
  // La última playlist elegida en este celular (se lee después de cargar para no romper la página).
  useEffect(() => {
    try {
      const i = list.findIndex((m) => m.u === localStorage.getItem(pickKey(slug)));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (i > 0) setSel(i);
    } catch {}
  }, [list, slug]);
  const cur = list[sel] ?? list[0];
  const src = cur ? embedUrl(cur.u) : null;
  if (!src)
    return (
      <a href={`/${slug}/admin/cuenta`} className="card flex items-center gap-3 px-4 py-3 text-sm">
        <span className="text-2xl">🎵</span>
        <span className="muted">Poné música en tu local: guardá tus playlists de Spotify o YouTube en Mi cuenta →</span>
      </a>
    );
  return (
    <div className="card space-y-2 overflow-hidden !rounded-2xl p-2">
      {list.length > 1 && (
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-1 pt-1">
          {list.map((m, i) => (
            <button
              key={m.u + i}
              type="button"
              onClick={() => {
                setSel(i);
                try {
                  localStorage.setItem(pickKey(slug), m.u);
                } catch {}
              }}
              className={`chip !h-8 shrink-0 !px-3 text-[12.5px] ${i === sel ? "on" : ""}`}
            >
              🎵 {m.n}
            </button>
          ))}
          <a href={`/${slug}/admin/cuenta`} className="chip !h-8 shrink-0 !px-3 text-[12.5px]">
            + Agregar
          </a>
        </div>
      )}
      <iframe key={src} src={src} title={`Música: ${cur.n}`} className="h-[152px] w-full rounded-xl border-0" allow="autoplay; encrypted-media; clipboard-write" loading="lazy" />
    </div>
  );
}

/** Editor en Mi cuenta: varias playlists/links con nombre. */
export function MusicEditor({ initial }: { initial: MusicLink[] }) {
  const [rows, setRows] = useState<MusicLink[]>(initial.length ? initial : [{ n: "", u: "" }]);
  const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  const set = (i: number, k: keyof MusicLink, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-2">
      <input type="hidden" name="musics" value={JSON.stringify(rows.filter((r) => r.u.trim()))} />
      {rows.map((r, i) => {
        const bad = r.u.trim() && (!isMusicUrl(r.u.trim()) || !embedUrl(r.u.trim()));
        return (
          <div key={i} className="card space-y-1.5 !rounded-xl p-2.5">
            <div className="flex gap-2">
              <input value={r.n} maxLength={40} placeholder={`Nombre (ej: Relax, Pop, Mañana)`} onChange={(e) => set(i, "n", e.target.value)} className={f} />
              <button type="button" aria-label="Quitar" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="shrink-0 rounded-xl border border-red-400/40 px-3 text-red-300">
                ✕
              </button>
            </div>
            <input value={r.u} maxLength={300} placeholder="https://www.youtube.com/playlist?list=… o link de Spotify" onChange={(e) => set(i, "u", e.target.value)} className={f} />
            {bad && <p className="text-[12.5px] text-amber-300">Ese link no es de YouTube o Spotify, o no se puede reproducir.</p>}
          </div>
        );
      })}
      {rows.length < MUSIC_MAX && (
        <button type="button" onClick={() => setRows([...rows, { n: "", u: "" }])} className="btn btn-dashed w-full">
          + Agregar otra playlist o link
        </button>
      )}
    </div>
  );
}
