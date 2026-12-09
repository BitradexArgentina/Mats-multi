/**
 * Seguimiento de la prueba gratis: en qué paso está cada tienda y el mensaje listo para mandarle.
 * Los mismos pasos usa el email automático (supabase/functions/mats-prueba): si cambiás un texto acá, cambialo allá.
 */
export const SITE = "https://mats-multi.matiaslaferrere12.workers.dev";

export const STEPS = [
  { key: "d1", label: "Día 1 · Bienvenida" },
  { key: "d3", label: "Día 3 · ¿Cargó sus servicios?" },
  { key: "d7", label: "Día 7 · Mitad de la prueba" },
  { key: "d12", label: "Faltan 3 días" },
  { key: "fin", label: "Último día" },
  { key: "r1", label: "Venció · está en días de gracia" },
  { key: "r3", label: "Pausada · 3 días" },
  { key: "r7", label: "Pausada · 7 días" },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];

const DAY = 864e5;

/** Paso que le toca hoy (el más avanzado que ya se cumplió). */
export function trialStep(createdAt: string, until: string | null, now = Date.now()): StepKey {
  const since = (now - new Date(createdAt).getTime()) / DAY;
  if (!until) return since >= 7 ? "d7" : since >= 3 ? "d3" : "d1";
  const left = (new Date(until).getTime() - now) / DAY;
  if (left <= -7) return "r7";
  if (left <= -3) return "r3";
  if (left <= 0) return "r1";
  if (left <= 1) return "fin";
  if (left <= 3) return "d12";
  if (since >= 7) return "d7";
  if (since >= 3) return "d3";
  return "d1";
}

export type StepCtx = {
  name: string;
  slug: string;
  left: number;
  turnos: number;
  early: number;
  grace: number;
  founder?: string;
};

/** Mensaje de WhatsApp (de Maty al dueño) para cada paso. */
export function stepText(k: StepKey, c: StepCtx) {
  const shop = `${SITE}/${c.slug}`;
  const panel = `${SITE}/${c.slug}/admin`;
  const early = c.early > 0 ? ` Si activás antes de que termine la prueba, tenés ${c.early}% de descuento.` : "";
  const founder = c.founder ? ` Todavía tenés el precio fundador: ${c.founder} por mes, para siempre.` : "";
  const wins = c.turnos > 0 ? ` ¡Ya recibiste ${c.turnos} ${c.turnos === 1 ? "reserva" : "reservas"} online! 🎉` : "";
  switch (k) {
    case "d1":
      return `¡Hola! Soy Maty de Multi Mats 👋 Tu tienda ${c.name} ya está lista:\n${shop}\n\nPrimer paso: entrá a tu panel y cargá tus servicios, tu logo y tus datos de pago:\n${panel}\n\nCualquier duda escribime por acá.`;
    case "d3":
      return `¡Hola! ¿Cómo vas con ${c.name}? 😊 Si ya cargaste tus servicios, compartí tu link en Instagram y en tus estados así te empiezan a reservar solas:\n${shop}\n\nSi querés, te ayudo a dejarla lista en 10 minutos.`;
    case "d7":
      return `¡Hola! Ya pasó una semana de tu prueba en Multi Mats.${wins}\n\nTip: poné el link en la bio de tu Instagram y te reservan sin escribirte:\n${shop}`;
    case "d12":
      return `¡Hola! Te quedan ${Math.max(1, Math.ceil(c.left))} días de prueba en ${c.name}.${wins}${early}${founder}\n\nLo activás desde tu panel con Mercado Pago en un toque:\n${panel}`;
    case "fin":
      return `¡Hola! Hoy termina tu prueba gratis de ${c.name}.${early}${founder}\n\nPara que tus clientas sigan reservando, activá tu plan desde el panel:\n${panel}`;
    case "r1":
      return `¡Hola! Tu prueba terminó, pero te dejo la tienda abierta ${c.grace} días más para que no pierdas reservas.${founder}\n\nActivala acá y sigue todo igual:\n${panel}`;
    case "r3":
      return `¡Hola! Tu tienda ${c.name} está en pausa, pero no se borró nada: tus servicios, tus clientas y tus reservas te esperan.${founder}\n\nSi la activás hoy, vuelve al instante:\n${panel}`;
    case "r7":
      return `¡Hola! Te guardé ${c.name} tal cual la dejaste.${founder} ¿Querés que te ayude a reactivarla? Es un toque desde acá:\n${panel}`;
  }
}

/** Termómetro: qué tan enganchado está el dueño (0 a 3). */
export function heat(r: { servicios: number; turnos: number; logo: boolean; last_in: string | null }, now = Date.now()) {
  let h = 0;
  if (r.servicios > 0 && r.logo) h++;
  if (r.turnos > 0) h++;
  if (r.last_in && now - new Date(r.last_in).getTime() < 3 * DAY) h++;
  return h;
}
