// Cliente Supabase del navegador para la academia.
// - Dueño/equipo (MATS.staff): la MISMA sesión (cookies) que el panel de Mats.
// - Alumnos: una sesión propia de ESTA academia (cookie mats-aca-<slug>, solo en /<slug>/academia),
//   así el mismo email tiene accesos independientes en cada academia y nunca se mezclan.
import { createBrowserClient } from "@supabase/ssr";
const M = window.MATS || {};
const own = (url, key) =>
  createBrowserClient(url, key, {
    isSingleton: false,
    cookieOptions: { name: "mats-aca-" + M.slug, path: "/" + M.slug + "/academia", sameSite: "lax", maxAge: 34560000 },
  });
window.supabase = {
  createClient: (url, key) => (M.staff || !M.slug ? createBrowserClient(url, key) : own(url, key)),
  panel: (url, key) => createBrowserClient(url, key, { isSingleton: false }),
};
