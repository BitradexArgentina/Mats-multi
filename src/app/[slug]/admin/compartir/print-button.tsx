"use client";

import qrcode from "qrcode-generator";
import { sharedKey } from "@/components/setup-progress";

/** Cartel del QR listo para imprimir, como imagen (un solo clic: se descarga). */
function poster(url: string, name: string) {
  const W = 1240, H = 1754; // A4 a 150 ppp
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const x = cv.getContext("2d")!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, W, H);
  x.fillStyle = "#111";
  x.textAlign = "center";
  x.font = "600 46px system-ui, sans-serif";
  x.fillText("ESCANEÁ Y RESERVÁ TU TURNO", W / 2, 230);
  const q = qrcode(0, "M");
  q.addData(url);
  q.make();
  const n = q.getModuleCount(), size = 860, m = Math.floor(size / (n + 4)), s = m * (n + 4), ox = (W - s) / 2, oy = 330;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(ox + (c + 2) * m, oy + (r + 2) * m, m, m);
  let fs = 84;
  x.font = `700 ${fs}px system-ui, sans-serif`;
  while (x.measureText(name).width > W - 160 && fs > 40) x.font = `700 ${(fs -= 4)}px system-ui, sans-serif`;
  x.fillText(name, W / 2, oy + s + 150);
  x.fillStyle = "#555";
  x.font = "400 34px system-ui, sans-serif";
  x.fillText(url.replace(/^https?:\/\//, ""), W / 2, oy + s + 230);
  return cv;
}

export function PrintButton({ slug, url, name }: { slug: string; url: string; name: string }) {
  const done = () => localStorage.setItem(sharedKey(slug), "1");
  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={() => {
          done();
          const a = document.createElement("a");
          a.href = poster(url, name).toDataURL("image/png");
          a.download = `QR ${name}.png`.replace(/[\\/:*?"<>|]/g, "");
          document.body.appendChild(a);
          a.click();
          a.remove();
        }}
        className="btn btn-primary !min-h-12"
      >
        ⬇️ Descargar el QR
      </button>
      <button type="button" onClick={() => (done(), window.print())} className="btn btn-outline !min-h-12">
        🖨️ Imprimir
      </button>
    </div>
  );
}
