import qrcode from "qrcode-generator";

/** Código QR en SVG (se arma en el servidor, sin servicios externos). */
export function QrCode({ value, className }: { value: string; className?: string }) {
  const q = qrcode(0, "M");
  q.addData(value);
  q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return (
    <svg viewBox={`0 0 ${n + 4} ${n + 4}`} className={className} shapeRendering="crispEdges" role="img" aria-label="Código QR de la tienda">
      <rect width="100%" height="100%" fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
