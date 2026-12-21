import { test } from "node:test";
import assert from "node:assert/strict";
import { looksLikeProgram, parseCourse } from "./course-ai.ts";

test("arma el curso con módulos, clases y preguntas; lo que falta queda vacío", () => {
  const raw = `**TITULO:** Curso de lifting
SUBTITULO: Aprendé a hacer lifting profesional
MODALIDAD: Presencial
PRECIO: -
DURACION: 2 jornadas
FECHAS: -
DESCRIPCION: Un curso práctico.
APRENDER:
- Diagnóstico de pestañas
- Aplicación de productos
PARA:
• Principiantes
MODULO: Teoría | Bases del lifting
1. Anatomía de la pestaña
2) Productos
MODULO: Práctica
- Clase 3: Práctica en modelo
PREGUNTAS:
- ¿Es presencial? | Sí, se cursa en el estudio.
- Pregunta sin respuesta`;
  const d = parseCourse(raw);
  assert.equal(d.t, "Curso de lifting");
  assert.equal(d.tipo, "presencial");
  assert.equal(d.price, 0);
  assert.equal(d.dates, "");
  assert.deepEqual(d.learn, ["Diagnóstico de pestañas", "Aplicación de productos"]);
  assert.deepEqual(d.who, ["Principiantes"]);
  assert.equal(d.mods.length, 2);
  assert.deepEqual(d.mods[0], { t: "Teoría", sum: "Bases del lifting", lessons: ["Anatomía de la pestaña", "Productos"] });
  assert.deepEqual(d.mods[1].lessons, ["Práctica en modelo"]);
  assert.deepEqual(d.faqs, [{ q: "¿Es presencial?", a: "Sí, se cursa en el estudio." }]);
});

test("precio escrito con puntos", () => {
  assert.equal(parseCourse("PRECIO: $150.000").price, 150000);
});

test("una lista de precios no es un programa; un temario sí", () => {
  assert.equal(looksLikeProgram("LISTA DE PRECIOS\nCapping corto $10.100\nCapping largo $11.200\nEsculpidas XL $15.000\nPedicura $9.800"), false);
  assert.equal(looksLikeProgram("CURSO DE LIFTING\nMódulo 1: Teoría\nValor $180.000"), true);
  assert.equal(looksLikeProgram("Introducción a la colorimetría\nTeoría del color\nPráctica en modelo"), true);
});
