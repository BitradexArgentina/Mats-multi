export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** true cuando faltan las variables de Supabase (p. ej. primer clon del repo). */
export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);
