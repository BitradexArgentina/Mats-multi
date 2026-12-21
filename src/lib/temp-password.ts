// Contraseña temporal corta y fácil (palabra + 4 números, sin guiones): se copia con un toque en WhatsApp.
// La dueña la cambia al entrar.
const WORDS = ["luna", "rosa", "flor", "perla", "brisa", "nube", "cielo", "lila", "coral", "seda", "miel", "jade", "vela", "aura"];
export const tempPassword = () => {
  const b = crypto.getRandomValues(new Uint16Array(2));
  return WORDS[b[0] % WORDS.length] + String(1000 + (b[1] % 9000));
};
