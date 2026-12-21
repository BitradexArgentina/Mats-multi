"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Qué pasó y qué hacer, en palabras simples (los códigos vienen de la base). */
const MSG: Record<string, string> = {
  NO_AUTORIZADO: "Tu usuario no tiene permiso para esto. Pedile al dueño que te lo habilite en Cuenta y equipo.",
  SOLO_DUENO_COBROS: "Los medios de pago solo los ve y los cambia el dueño de la tienda.",
  LIMITE_SERVICIOS: "Llegaste al máximo de servicios de tu plan. Apagá alguno o sumá un plan más grande en Mi cuenta → Tu plan.",
  LIMITE_TURNOS: "Llegaste a los turnos de este mes de tu plan. Los que ya tenés siguen en pie. Para sumar más, elegí un plan más grande en Mi cuenta → Tu plan.",
  SIN_LUGAR: "Hoy no queda lugar en el plan Gratis. Escribile a Mats, o elegí un plan en Mi cuenta → Tu plan y tu tienda se abre al instante.",
  LIMITE_FOTOS: "Cargaste más fotos de las que permite tu plan. Sacá alguna y guardá de nuevo.",
  LIMITE_PROFESIONALES: "Llegaste al máximo de profesionales de tu plan. Para sumar más, mirá los planes en Mi cuenta → Tu plan.",
  LIMITE_EQUIPO: "Ya tenés el máximo de personas en tu equipo. Quitá a alguien para sumar a otra.",
  LIMITE_CURSOS: "Llegaste al máximo de cursos de tu plan. Pedí más a Mats.",
  EMAIL_INVALIDO: "Ese email no parece válido. Revisá que esté bien escrito.",
  EMAIL_USADO: "Ese email ya está en uso. Probá con otro.",
  CLAVE_CORTA: "La contraseña tiene que tener al menos 8 caracteres.",
  DATOS_INVALIDOS: "Falta completar algo o hay un dato mal escrito. Revisá los campos y guardá de nuevo.",
  FALTAN_DATOS: "Falta completar algo. Revisá los campos y guardá de nuevo.",
  FALTA_NOMBRE: "Falta el nombre. Escribilo y guardá de nuevo.",
  RANGO_INVALIDO: "La hora de fin tiene que ser después de la de inicio.",
  FECHA: "Esa fecha no es válida. Elegí otra.",
  RESERVA_NO_MODIFICABLE: "Ese turno ya no se puede cambiar (ya pasó o está cancelado).",
  NO_ENCONTRADO: "No encontramos eso. Puede que ya se haya borrado. Actualizá la pantalla.",
  NO_EXISTE: "No encontramos eso. Puede que ya se haya borrado. Actualizá la pantalla.",
  PLAN: "Esto no está incluido en tu plan. Podés sumarlo hablando con Mats.",
  HABLAR_CON_MATS: "Para esto escribile a Mats y lo resolvemos juntos.",
  DEMASIADOS_INTENTOS: "Hiciste muchos intentos seguidos. Esperá un minuto y probá de nuevo.",
};

export function OopsNote() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const code = sp.get("oops");
  if (!code) return null;
  const text = MSG[code] ?? "No se pudo guardar. Revisá tu conexión y probá de nuevo. Si sigue pasando, escribile a Mats.";
  const close = () => {
    const q = new URLSearchParams(sp.toString());
    q.delete("oops");
    router.replace(path + (q.size ? `?${q}` : ""), { scroll: false });
  };
  return (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-400/50 bg-red-500/10 px-3.5 py-3 text-[13.5px] leading-snug text-red-100">
      <span className="text-lg">⚠️</span>
      <p className="flex-1">
        <b className="block">No se guardó</b>
        {text}
      </p>
      <button type="button" onClick={close} aria-label="Cerrar aviso" className="px-1 text-base opacity-70">
        ✕
      </button>
    </div>
  );
}
