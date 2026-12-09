/** Pantalla de carga del panel: aparece al instante al tocar una sección mientras llegan los datos. */
export default function Loading() {
  return (
    <section className="space-y-4" aria-busy="true" aria-label="Cargando">
      {[96, 180, 140].map((h, i) => (
        <div key={i} className="card animate-pulse p-4" style={{ height: h, opacity: 1 - i * 0.2 }}>
          <div className="h-3 w-1/3 rounded bg-white/10" />
          <div className="mt-3 h-3 w-2/3 rounded bg-white/5" />
        </div>
      ))}
    </section>
  );
}
