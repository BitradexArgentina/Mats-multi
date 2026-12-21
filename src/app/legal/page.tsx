import { MatsBrand } from "@/components/mats-brand";
import Link from "@/components/link";

export const metadata = { title: "Privacidad y condiciones · Multi Mats" };

type Part = [string, string[]];

const PRIVACIDAD: Part[] = [
  ["Quién es responsable", [
    "Multi Mats es una plataforma que le da a cada negocio su tienda de reservas, su panel y, si lo elige, su academia online. Cada negocio decide qué datos pide y para qué los usa: es el responsable de los datos de sus clientes y estudiantes. Multi Mats los guarda y los procesa por cuenta del negocio, solo para que la tienda funcione.",
  ]],
  ["Qué datos se guardan", [
    "De quien reserva o compra: nombre, teléfono, email, los turnos y pedidos, y el comprobante de pago si lo envía.",
    "De estudiantes de una academia: nombre, email, el avance en los cursos y los certificados.",
    "De los dueños de cada negocio: nombre, email, teléfono, los datos de la tienda y el plan contratado.",
    "No guardamos números de tarjeta. Los pagos con Mercado Pago se hacen en Mercado Pago, y las transferencias van directo a la cuenta del negocio.",
  ]],
  ["Para qué se usan", [
    "Para confirmar, recordar, cambiar o cancelar turnos; para dar acceso a los cursos; para avisar al negocio de cada reserva; y para el soporte de la plataforma. No vendemos datos ni los usamos para publicidad de terceros.",
  ]],
  ["Con quién se comparten", [
    "Solo con los servicios que hacen funcionar la plataforma: alojamiento y base de datos (Cloudflare y Supabase), envío de emails (Brevo) y Mercado Pago cuando el cliente elige pagar por ahí. Cada tienda está separada de las demás: un negocio nunca ve los datos de otro.",
  ]],
  ["Datos de cobro del negocio", [
    "Las claves y datos de cobro de cada tienda los administra solo su dueño. El equipo de Multi Mats puede ver si un medio de pago está configurado, pero no accede a credenciales ni puede cambiarlas.",
  ]],
  ["Cuánto tiempo se guardan", [
    "Mientras la tienda esté activa y lo necesite para su historial. Si una tienda se da de baja, sus datos se borran a pedido del dueño o se conservan pausados para que pueda volver.",
  ]],
  ["Tus derechos", [
    "Podés pedir ver, corregir o borrar tus datos. Escribile primero al negocio donde reservaste o estudiás; si no te responde, escribinos a nosotros y te ayudamos. Respondemos dentro de los 10 días hábiles para el acceso y 5 días hábiles para corregir o borrar, como fija la Ley 25.326.",
    "La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, atiende las denuncias y reclamos de quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.",
  ]],
  ["Seguridad", [
    "Las conexiones van cifradas (https), cada tienda está aislada por reglas en la base de datos, las claves se guardan cifradas y los avisos de pago se verifican directamente con Mercado Pago.",
  ]],
];

const CONDICIONES: Part[] = [
  ["El servicio", [
    "Multi Mats da a cada negocio una tienda online con turnos, carrito, cobros, panel de administración y, según el plan, academia. Las funciones de cada plan son las que se muestran en la página de planes al momento de contratar.",
  ]],
  ["Prueba y planes", [
    "La prueba gratis dura los días indicados al registrarse. Al terminar, la tienda pasa al plan Gratis si está disponible, con los límites de turnos, servicios y funciones que se muestran en la página de planes; lo que supere esos límites se oculta, no se borra. Si el plan Gratis no está disponible, la tienda se pausa. Al vencer un plan pago sin renovar, la tienda se pausa: no se borra nada y vuelve a activarse al pagar.",
    "Una tienda del plan Gratis que pasa mucho tiempo sin uso recibe avisos por mail, después se pausa y, si sigue sin uso, puede eliminarse. Su dueño puede reabrirla desde el panel mientras no se haya eliminado, si queda lugar en el plan Gratis.",
  ]],
  ["Cobros del negocio", [
    "Multi Mats no cobra comisión sobre las ventas. Cada negocio conecta su propia cuenta de Mercado Pago o sus datos de transferencia y recibe el 100% de lo que cobra.",
  ]],
  ["Responsabilidad del negocio", [
    "Cada negocio es responsable de sus precios, servicios, textos, fotos, políticas de cancelación y de atender a sus clientes. Debe tener derecho a usar las fotos y marcas que sube.",
  ]],
  ["Uso correcto", [
    "No se permite usar la plataforma para actividades ilegales, para enviar mensajes no pedidos ni para intentar acceder a datos de otras tiendas. Podemos pausar una tienda que lo haga.",
  ]],
  ["Disponibilidad", [
    "Trabajamos para que la plataforma esté siempre en línea, pero puede haber cortes breves por mantenimiento o por fallas de los proveedores. Avisamos los cambios importantes con anticipación.",
  ]],
  ["Cambios", [
    "Podemos actualizar estas condiciones. La versión vigente es siempre la publicada en esta página, con su fecha.",
  ]],
];

function Block({ id, title, parts }: { id: string; title: string; parts: Part[] }) {
  return (
    <section id={id} className="space-y-4 scroll-mt-6">
      <h2 className="title-grad text-[26px] leading-tight">{title}</h2>
      {parts.map(([t, ps]) => (
        <div key={t} className="space-y-1.5">
          <h3 className="font-head text-[16px] font-bold">{t}</h3>
          {ps.map((p) => (
            <p key={p.slice(0, 24)} className="text-[14px] leading-relaxed text-[var(--soft)]">{p}</p>
          ))}
        </div>
      ))}
    </section>
  );
}

export default function Page() {
  return (
    <main className="store mx-auto w-full max-w-2xl flex-1 space-y-8 px-5 pb-16 pt-8">
      <MatsBrand link className="w-28" />
      <div className="space-y-2">
        <p className="eyebrow">Multi Mats</p>
        <h1 className="title-grad text-[34px] leading-tight">Privacidad y condiciones</h1>
        <p className="text-[13px] text-[var(--soft)]">Vigente desde el 14 de diciembre de 2026.</p>
        <p className="flex gap-4 text-[14px]">
          <a href="#privacidad" className="text-[var(--pk)] underline-offset-2 hover:underline">Privacidad</a>
          <a href="#condiciones" className="text-[var(--pk)] underline-offset-2 hover:underline">Condiciones de uso</a>
        </p>
      </div>
      <Block id="privacidad" title="Política de privacidad" parts={PRIVACIDAD} />
      <Block id="condiciones" title="Condiciones de uso para negocios" parts={CONDICIONES} />
      <p className="text-[13px] text-[var(--soft)]">
        ¿Dudas? <Link href="/" className="text-[var(--pk)]">Volvé a Multi Mats</Link> y escribinos por WhatsApp.
      </p>
    </main>
  );
}
