import { test } from "node:test";
import assert from "node:assert/strict";
import { ACA_DEFAULTS, accessOf, buildSite, monthsOf, parseWriting } from "./academia-setup.ts";

test("lee la redacción de la IA", () => {
  const w = parseWriting("**FRASE:** Aprendé colorimetría con práctica real\nSOBRE: Enseñamos. Practicamos. Lográs.\nCONFIANZA: Formación con acompañamiento\nAREA: 🎨 | Colorimetría | Teoría y práctica del color\nAREA: ✂️ | Cortes\nAREA: 💆 | Tratamientos | Nutrición y reconstrucción");
  assert.equal(w.q, "Aprendé colorimetría con práctica real");
  assert.equal(w.areas, "🎨|Colorimetría|Teoría y práctica del color\n💆|Tratamientos|Nutrición y reconstrucción");
});

test("sin números cargados no hay franja de números; preguntas según las respuestas", () => {
  const s = buildSite({ ...ACA_DEFAULTS, teach: "alisado", vivo: false, cert: true }, { name: "Aura", mp: true }, { q: "", about: "", areas: "", trust: "" });
  assert.equal(s.nums, "");
  assert.equal(s.t1, "Aprendé alisado");
  assert.equal(s.acc, "con Aura");
  assert.match(s.faqs, /¿Cómo pago\?\|Con Mercado Pago\. Podés reservar tu lugar con una seña del 30%/);
  assert.match(s.faqs, /examen final con 70%/);
  assert.doesNotMatch(s.faqs, /en vivo/);
});

test("con números los muestra tal cual", () => {
  const s = buildSite({ ...ACA_DEFAULTS, teach: "x", students: 800, years: 12 }, { name: "A" }, { q: "", about: "", areas: "", trust: "" });
  assert.equal(s.nums, "800|Estudiantes formados\n12|Años de experiencia");
});

test("respuestas escritas: acceso por 30 días y mentoría", () => {
  const s = buildSite({ ...ACA_DEFAULTS, teach: "x", custom: { access: "Tenés acceso durante 30 días", extra: "Mentoría de 3 clases" } }, { name: "A" }, { q: "", about: "", areas: "", trust: "" });
  assert.match(s.faqs, /¿Por cuánto tiempo tengo acceso\?\|Tenés acceso durante 30 días\./);
  assert.doesNotMatch(s.faqs, /12 meses/);
  assert.match(s.bens, /Mentoría de 3 clases/);
  assert.equal(monthsOf("30 días"), 1);
  assert.equal(monthsOf("1 año"), 12);
  assert.equal(monthsOf("3 clases"), null);
});

test("acceso de un curso con las palabras del dueño", () => {
  assert.deepEqual(accessOf("30 días"), { u: "d", n: 30 });
  assert.deepEqual(accessOf("Mentoría de 3 clases"), { u: "c", n: 3 });
  assert.deepEqual(accessOf("4 semanas"), { u: "d", n: 28 });
  assert.deepEqual(accessOf("2 meses"), { u: "m", n: 2 });
  assert.deepEqual(accessOf("1 año"), { u: "y", n: 1 });
  assert.deepEqual(accessOf("de por vida"), { u: "none" });
  assert.equal(accessOf(""), null);
  assert.deepEqual(accessOf("3 sesiones"), { u: "c", n: 3 });
});
