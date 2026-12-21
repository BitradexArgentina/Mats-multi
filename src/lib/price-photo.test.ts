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
