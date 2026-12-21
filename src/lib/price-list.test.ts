import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePriceList } from "./price-list.ts";

test("lista pegada con categorías, precios y duraciones", () => {
  const r = parsePriceList(`Pestañas:
• Lifting de pestañas $18.000 60 min
- Extensiones clásicas - 25000 - 1 h 30
Uñas
Esmaltado semi 12.500
Kapping $15000 (45 min)`);
  assert.deepEqual(r, [
    { name: "Lifting de pestañas", price: 18000, duration: 60, category: "Pestañas" },
    { name: "Extensiones clásicas", price: 25000, duration: 90, category: "Pestañas" },
    { name: "Esmaltado semi", price: 12500, duration: 60, category: "Uñas" },
    { name: "Kapping", price: 15000, duration: 45, category: "Uñas" },
  ]);
});
