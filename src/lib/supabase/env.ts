// Datos públicos (ya viajan en la web). El respaldo permite compilar las versiones de prueba sin cargar variables.
export const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://icakbbddfyusvoemjjgb.supabase.co";
export const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_KTXQbdjd5iSO_eRA-c3QrA_JNPPpvuG";

/** true cuando hay datos de Supabase (siempre, gracias al respaldo). */
export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);
