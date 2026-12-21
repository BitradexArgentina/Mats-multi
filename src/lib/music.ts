// Música del panel: varias playlists o links de YouTube/Spotify guardados por tienda.
// Solo se carga UN reproductor a la vez (iframe de YouTube/Spotify), así no pesa ni en la tienda ni en el servidor.
export type MusicLink = { n: string; u: string };
export const MUSIC_MAX = 12;
export const isMusicUrl = (u: string) => /^https:\/\/(open\.spotify\.com|(www\.|m\.)?youtube\.com|youtu\.be|music\.youtube\.com)\//.test(u);

export function embedUrl(u: string) {
  try {
    const x = new URL(u);
    if (x.hostname === "open.spotify.com") return `https://open.spotify.com/embed${x.pathname.replace(/^\/intl-[a-z]+/, "").replace(/^\/embed/, "")}`;
    const list = x.searchParams.get("list");
    if (list) return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(list)}`;
    const m = x.pathname.match(/^\/(shorts|live|embed)\/([\w-]{6,})/);
    const v = x.hostname === "youtu.be" ? x.pathname.slice(1) : (m?.[2] ?? x.searchParams.get("v"));
    if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
  } catch {}
  return null;
}

/** Lista guardada (con la música vieja de un solo link incluida). */
export function musicList(panel?: { music?: string; musics?: MusicLink[] }): MusicLink[] {
  const l = (panel?.musics ?? []).filter((m) => m && isMusicUrl(m.u));
  if (!l.length && panel?.music && isMusicUrl(panel.music)) return [{ n: "Mi música", u: panel.music }];
  return l.slice(0, MUSIC_MAX);
}
