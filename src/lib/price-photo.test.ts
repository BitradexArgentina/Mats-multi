import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReply } from "./price-photo.ts";

test("lee el JSON del modelo, deja vacío lo que no está y descarta lo que no tiene precio", () => {
  const out = parseReply({
    response: 'Acá está: {"items":[{"nombre":"Lifting de pestañas","precio":"$18.000","duracion_min":60,"categoria":"Pestañas"},{"nombre":"Perfilado","precio":null,"duracion_min":null},{"nombre":"Todos los servicios incluyen","precio":null},{"nombre":"","precio":5000}]}',
  });
  assert.deepEqual(out, [
    { nombre: "Lifting de pestañas", precio: 18000, duracion_min: 60, categoria: "Pestañas" },
  ]);
});

test("respuesta rota o sin lista: nada", () => {
  assert.deepEqual(parseReply({ response: "no veo nada" }), []);
  assert.deepEqual(parseReply({ response: '{"items":"x"}' }), []);
  assert.deepEqual(parseReply({ items: [{ nombre: "Corte", precio: 9000 }] }), [{ nombre: "Corte", precio: 9000, duracion_min: null, categoria: "" }]);
});

test("lee el formato corto de renglones", () => {
  const out = parseReply({ response: "nombre | precio | minutos | categoría\n1. Capping corto | 10100 | - | Uñas\n- Lifting | $22.000 | 60 | -\nTodos los servicios incluyen | - | - | -" });
  assert.deepEqual(out, [
    { nombre: "Capping corto", precio: 10100, duracion_min: null, categoria: "Uñas" },
    { nombre: "Lifting", precio: 22000, duracion_min: 60, categoria: "" },
  ]);
});

test("categoría en mayúsculas se pasa a «Cortes»", () => {
  assert.equal(parseReply("Corte clásico | 8000 | - | CORTES")[0]?.categoria, "Cortes");
  assert.equal(parseReply("Corte | 8000 | - | Uñas")[0]?.categoria, "Uñas");
});

test("marca solo lo dudoso", async () => {
  const { doubts } = await import("./price-photo.ts");
  const d = doubts(
    [
      { nombre: "Corte", precio: 10000, duracion_min: 30 },
      { nombre: "Barba", precio: 8000, duracion_min: 20 },
      { nombre: "Color", precio: 15000, duracion_min: 60 },
      { nombre: "Peinado", precio: 120000, duracion_min: 45 },
      { nombre: "Lavado", precio: null, duracion_min: null },
    ],
    true,
  );
  assert.deepEqual(d[0], []);
  assert.deepEqual(d[3], ["Precio muy distinto al resto"]);
  assert.deepEqual(d[4], ["Sin precio", "Falta la duración"]);
});
