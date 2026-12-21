import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ANSWERS, buildFaq, buildPolicies, buildPolicy, depOf, scheduleText } from "./rules.ts";

const on = (from: string, to: string) => ({ on: true, from, to });

test("horario agrupado de lunes a viernes y sábado aparte", () => {
  const days = { "1": on("09:00", "18:00"), "2": on("09:00", "18:00"), "3": on("09:00", "18:00"), "4": on("09:00", "18:00"), "5": on("09:00", "18:00"), "6": on("09:00", "13:30"), "0": { on: false, from: "09:00", to: "18:00" } };
  assert.equal(scheduleText(days), "Lunes a viernes de 9 a 18 h y sábado de 9 a 13:30 h");
  assert.equal(scheduleText({}), "");
});

test("política con seña y seña a favor", () => {
  const p = buildPolicy(DEFAULT_ANSWERS);
  assert.match(p, /seña del 30%/);
  assert.match(p, /a tu favor para un nuevo turno dentro de los 30 días/);
  assert.match(p, /tolerancia de 15 minutos/);
  assert.ok(p.length <= 1000);
});

test("sin seña no habla de devolver la seña", () => {
  const a = { ...DEFAULT_ANSWERS, dep: 0, noshow: "pierde" as const };
  const p = buildPolicy(a);
  assert.match(p, /sin seña/);
  assert.doesNotMatch(p, /se pierde la seña|devolvemos/);
});

test("preguntas: 6 como máximo y sin dirección inventada", () => {
  const f = buildFaq(DEFAULT_ANSWERS, { name: "Tienda", transfer: true });
  assert.equal(f.length, 6);
  assert.ok(f.every((x) => !/Estamos en/.test(x.a)));
  assert.match(f.find((x) => /pago/.test(x.q))!.a, /online con transferencia/);
  const g = buildFaq(DEFAULT_ANSWERS, { name: "Tienda", address: "Av. Siempre Viva 123" });
  assert.ok(g.some((x) => /Av\. Siempre Viva 123/.test(x.a)));
});

test("políticas del local con nombre", () => {
  assert.match(buildPolicies(DEFAULT_ANSWERS, { name: "Mel Nails" }), /^Estas son las condiciones de Mel Nails/);
});

test("las respuestas escritas reemplazan la frase de esa pregunta", () => {
  const p = buildPolicy({ ...DEFAULT_ANSWERS, custom: { late: "Si llegás más de 10 minutos tarde, el turno se reprograma", rest: "" } });
  assert.match(p, /• Si llegás más de 10 minutos tarde, el turno se reprograma\./);
  assert.doesNotMatch(p, /tolerancia de 15/);
  assert.match(p, /El resto se abona/);
});

test("seña escrita: entiende % o sin seña, y no repite el % armado", () => {
  assert.equal(depOf("Seña del 50% por transferencia"), 50);
  assert.equal(depOf("No pedimos seña"), 0);
  assert.equal(depOf("Seña de $5.000"), null);
  const f = buildFaq({ ...DEFAULT_ANSWERS, custom: { dep: "Seña de $5.000 por transferencia." } }, { name: "X" });
  assert.doesNotMatch(f[0].a, /30%/);
});
