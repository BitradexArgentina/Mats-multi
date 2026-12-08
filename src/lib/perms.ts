/** Lo que el dueño puede habilitar a cada persona de su equipo. */
export const PERMS = [
  { key: "turnos", label: "Turnos y agenda" },
  { key: "clientas", label: "Clientas" },
  { key: "servicios", label: "Servicios" },
  { key: "promos", label: "Promos" },
  { key: "caja", label: "Caja y estadísticas" },
] as const;
export type Perm = (typeof PERMS)[number]["key"];
