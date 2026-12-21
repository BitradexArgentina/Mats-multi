import { test } from "node:test";
import assert from "node:assert/strict";
import { bestTemplate, similarity, type TemplateItem } from "./service-match.ts";

const T = (name: string, store = "aura-estetica"): TemplateItem => ({ name, short: "", descr: "", duration_min: 60, kind: "service", store });

test("parecido de nombres", () => {
  assert.equal(similarity("Lifting de pestañas", "LIFTING DE PESTAÑAS"), 1);
  assert.ok(similarity("Uñas", "Uñas en gel esculpidas XL") < 0.6);
});

test("elige la plantilla más parecida o ninguna", () => {
  const list = [T("Lifting de pestañas"), T("Manicura semipermanente"), T("Uñas en gel"), T("Corte clásico", "fox-barber")];
  assert.equal(bestTemplate("Lifting pestañas", list)?.name, "Lifting de pestañas");
  assert.equal(bestTemplate("Esmaltado semipermanente", list), null);
  assert.equal(bestTemplate("Uñas de gel", list)?.name, "Uñas en gel");
  assert.equal(bestTemplate("Depilación definitiva", list), null);
});
