/**
 * Memoria corta dentro del servidor (cada copia del servidor en Cloudflare guarda lo suyo unos segundos).
 * Con muchas visitas a la vez evita ir a la base por cada página. Se limpia al guardar cambios (refreshStore).
 */
type Entry = { at: number; v: Promise<unknown> };
const box = new Map<string, Entry>();
const MAX = 2000;

export function memo<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = box.get(key);
  if (hit && now - hit.at < ttlMs) return hit.v as Promise<T>;
  const v = load().catch((e) => {
    box.delete(key); // un error no queda guardado
    throw e;
  });
  if (box.size >= MAX) box.delete(box.keys().next().value as string);
  box.set(key, { at: now, v });
  return v;
}

export function forget(prefix: string) {
  for (const k of box.keys()) if (k.startsWith(prefix)) box.delete(k);
}
