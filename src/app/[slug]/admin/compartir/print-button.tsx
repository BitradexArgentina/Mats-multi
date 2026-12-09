"use client";

import { sharedKey } from "@/components/setup-progress";

export function PrintButton({ slug }: { slug: string }) {
  return (
    <button type="button" onClick={() => {
        localStorage.setItem(sharedKey(slug), "1");
        window.print();
      }} className="btn btn-outline !min-h-12">
      🖨️ Imprimir el QR para el local
    </button>
  );
}
