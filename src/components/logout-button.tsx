/** Botón «Cerrar sesión»: sale de la cuenta y lleva al ingreso; después vuelve a `next`. */
export function LogoutButton({ next = "/", label = "Cerrar sesión", className = "chip !h-9 text-sm" }: { next?: string; label?: string; className?: string }) {
  return (
    <form action={`/salir?next=${encodeURIComponent(next)}`} method="post">
      <button type="submit" className={className}>
        {label}
      </button>
    </form>
  );
}
