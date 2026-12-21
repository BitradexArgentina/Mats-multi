/**
 * Funciones en prueba: se ven solo en estas tiendas hasta que Maty las apruebe para todas.
 * Al aprobar, se vacía la lista (o se saca el chequeo).
 */
export const BETA_STORES: readonly string[] = [];
/** Con la lista vacía, todo está activo para todas las tiendas (aprobado por Maty el 2026-12-21). */
export const betaOn = (slug: string) => BETA_STORES.length === 0 || BETA_STORES.includes(slug);
