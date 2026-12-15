/**
 * Mensajes de WhatsApp para los clientes, con el tono de Luciana Moyano Studio:
 * cortos, cálidos, con el nombre de la marca, agradecimiento y el link cuando hace falta.
 * WhatsApp arma la vista previa del link con la foto y el nombre de la tienda.
 */
export type MsgCtx = {
  first: string;
  biz: string;
  service?: string;
  when?: string;
  time?: string;
  addr?: string;
  /** Link «Tu turno» (ver, cambiar o cancelar). */
  link?: string;
  /** Link de la tienda para reservar. */
  store?: string;
  selfOn?: boolean;
  /** Link de reseñas en Google del negocio (si lo cargó). */
  rev?: string;
};

const hi = (c: MsgCtx) => `¡Hola${c.first ? ` ${c.first}` : ""}! 💜`;
const at = (c: MsgCtx) => (c.addr ? `\n📍 ${c.addr}` : "");
const plus15 = (t?: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? "");
  if (!m) return "";
  const x = Number(m[1]) * 60 + Number(m[2]) + 15;
  return `${String(Math.floor(x / 60) % 24).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};

export const clientMsg = {
  /** Pedir reseña (idéntico a Luciana), con el link del turno donde deja las estrellas. */
  resena: (c: MsgCtx) => `${hi(c)} Gracias por elegirnos para tu *${c.service}*. Si te gustó el resultado, ¿nos dejarías una reseña? Nos ayuda muchísimo 🙏✨${c.rev || c.link ? `\n${c.rev || c.link}` : ""}`,
  /** Cuidados después del servicio (idéntico a Luciana). */
  cuidados: (c: MsgCtx, care: string) => `${hi(c)} Gracias por venir. Te dejo los cuidados para tu *${c.service}*:\n\n${care}\n\nCualquier duda, escribime. ✨`,
  /** Turno confirmado (idéntico a Luciana) con la tarjeta del turno. */
  confirmado: (c: MsgCtx) =>
    c.link
      ? `${hi(c)} Tu turno quedó confirmado. ¡Muchas gracias por elegir ${c.biz} y confiar en nuestro trabajo! ✨\n\n🎟️ Tu tarjeta con el turno confirmado:\n👉 ${c.link}${c.selfOn ? "\n\n🔁 Si necesitás modificar o cancelar tu turno, podés hacerlo desde este mismo enlace." : ""}\n\n💜 ¡Nos encanta acompañarte y esperamos que disfrutes tu experiencia con nosotros!`
      : `${hi(c)} Tu turno de *${c.service}* quedó *reservado* para el ${c.when}.${at(c)}\n\n¡Gracias por elegir *${c.biz}*! Te esperamos ✨`,
  recordar: (c: MsgCtx) =>
    `${hi(c)} Te recordamos tu turno de *${c.service}* en *${c.biz}* el ${c.when}.${at(c)}${c.link ? `\n\n🎟️ Tu turno: ${c.link}` : ""}\n\nSi no podés venir, avisanos por acá. ¡Te esperamos! ✨`,
  demora: (c: MsgCtx) =>
    `${hi(c)} Te escribimos de *${c.biz}*: estamos con una pequeña demora de 15 minutos. Te esperamos a las ${plus15(c.time) || c.time} h. ¡Perdón y gracias por la paciencia! 🙏`,
  libre: (c: MsgCtx) =>
    `${hi(c)} Te escribimos de *${c.biz}*: si querés, ya podés venir que estamos libres. Si no, te esperamos a las ${c.time} h como quedamos ✨`,
  reprogramar: (c: MsgCtx) =>
    `${hi(c)} ¿Cómo estás? Te escribimos de *${c.biz}* por tu turno de *${c.service}* del ${c.when}. Nos surgió un imprevisto y queríamos consultarte, con mucho respeto, si podemos pasarlo a otro día u horario que te quede cómodo. Decinos qué te viene mejor y lo coordinamos.\n\n¡Mil disculpas y gracias por tu comprensión! 🙏✨`,
  rechazar: (c: MsgCtx) =>
    `${hi(c)} Te escribimos de *${c.biz}*. Lamentablemente no pudimos confirmar tu reserva de *${c.service}* del ${c.when}.${c.store ? `\n\nSi querés, elegí otro horario acá y te lo confirmamos:\n👉 ${c.store}` : ""}\n\n¡Gracias por tu paciencia y por elegirnos! ✨`,
  cancelar: (c: MsgCtx) =>
    `${hi(c)} Te escribimos de *${c.biz}*. Por un imprevisto tuvimos que cancelar tu turno de *${c.service}* del ${c.when}. ¡Te pedimos mil disculpas!${c.store ? `\n\nPodés elegir otro horario acá:\n👉 ${c.store}` : "\n\nEscribinos y lo reprogramamos."}\n\nGracias por tu comprensión 🙏`,
  retoque: (c: MsgCtx) =>
    `${hi(c)} Ya pasaron unos días desde tu *${c.service}* en *${c.biz}* y es el momento ideal para el retoque, así sigue perfecto ✨\n\nReservá tu turno acá:\n👉 ${c.store}`,
  espera: (c: MsgCtx) =>
    `${hi(c)} Te escribimos de *${c.biz}*: se liberó un horario${c.service ? ` para *${c.service}*` : ""}. Si lo querés, reservalo acá antes de que lo tome otra persona:\n👉 ${c.store} ✨`,
  cumple: (c: MsgCtx, gift?: string) =>
    `¡Feliz cumpleaños ${c.first}! 🎂💜 Que tengas un día hermoso.${gift ? `\n\n🎁 ${gift}` : ""}\n\nCon cariño, *${c.biz}* ✨`,
  hola: (c: MsgCtx) => `${hi(c)} Te escribimos de *${c.biz}*. `,
};
