// Cliente Supabase del navegador con la MISMA sesión (cookies) que el panel de Mats.
import { createBrowserClient } from "@supabase/ssr";
window.supabase = { createClient: (url, key) => createBrowserClient(url, key) };
