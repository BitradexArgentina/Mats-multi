import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFicha } from "./ficha-ai.ts";

test("arma la ficha con secciones y lenguaje neutro", () => {
  const f = parseFicha(`FRASE: Uñas prolijas y resistentes 💅
DESCRIPCIÓN: Servicio de capping. Ideal para salir renovada.
## Qué incluye
- Preparación de la uña.
• Esmaltado.
## Antes del turno
• Llegar puntual.
## Cuidados después
• No usar las uñas como herramienta.
## Mantenimiento y retoques
Renovar cuando crezca la uña.`);
  assert.equal(f.short, "Uñas prolijas y resistentes 💅");
  assert.equal(
    f.descr,
    "Servicio de capping. Ideal para salir con más bienestar.\n\n## Qué incluye\n• Preparación de la uña.\n• Esmaltado.\n\n## Antes del turno\n• Llegar puntual.\n\n## Cuidados después\n• No usar las uñas como herramienta.\n\n## Mantenimiento y retoques\nRenovar cuando crezca la uña.",
  );
});
