/**
 * Funciones en prueba: se ven solo en estas tiendas hasta que Maty las apruebe para todas.
 * Al aprobar, se vacía la lista (o se saca el chequeo).
 */
export const BETA_STORES = ["demo", "prueba-ia-tienda", "prueba-ia-academia"];
export const betaOn = (slug: string) => BETA_STORES.includes(slug);
