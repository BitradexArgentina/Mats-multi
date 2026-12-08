/** Teléfono argentino → formato de wa.me (549 + área + número, sin 0 ni 15). */
export function waPhone(raw: string | undefined | null) {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("54")) d = d.slice(2);
  if (d.startsWith("9")) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  // 11 15 1234 5678 → 11 1234 5678 (el 15 va después del código de área de 2 a 4 dígitos).
  if (d.length === 12) d = d.replace(/^(\d{2,4}?)15(\d{6,8})$/, "$1$2");
  return d.length >= 10 ? `549${d}` : d;
}

export function waLink(phone: string | undefined | null, text: string) {
  const p = waPhone(phone);
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}
