import { test } from "node:test";
import assert from "node:assert/strict";
import { brandPrompt, cut, logoColors, neutral, parseBrand } from "./brand-ai.ts";

test("lee las líneas y respeta los máximos", () => {
  const w = parseBrand("FRASE: Tu momento de cuidado empieza acá mismo hoy\nBIENVENIDA: Reservá tu turno online en minutos.\nTARJETA_TAG: Uñas · Cuidado · Estilo\nSOBRE: Somos un estudio de uñas.\nCOSA: nada");
  assert.ok(w.headline.length <= 30);
  assert.equal(w.welcome, "Reservá tu turno online en minutos.");
  assert.equal(w.tc_tag, "Uñas · Cuidado · Estilo");
  assert.equal(w.about, "Somos un estudio de uñas.");
  assert.equal(w.cta_title, "");
});

test("corta sin dejar media palabra", () => {
  assert.equal(cut("Tu momento de cuidado empieza acá", 22), "Tu momento de cuidado");
  assert.equal(cut("¿Querés cuidarte? Reservá tu turno hoy", 33), "¿Querés cuidarte? Reservá");
  assert.equal(cut("Experimentá bienestar en cada visita", 30), "Experimentá bienestar");
});

test("el prompt lleva lo que contó el dueño y prohíbe inventar", () => {
  const p = brandPrompt({ name: "Fox", rubro: "Barbería", services: ["Corte", "Barba"], diff: "Atendemos con turno sin esperas", tone: "otro", toneText: "canchero" });
  assert.match(p, /sin esperas/);
  assert.match(p, /canchero/);
  assert.match(p, /no inventes/i);
});

test("colores del logo: ignora fondo blanco y negro", () => {
  const px: number[] = [];
  for (let i = 0; i < 400; i++) px.push(255, 255, 255, 255);
  for (let i = 0; i < 200; i++) px.push(0, 0, 0, 255);
  for (let i = 0; i < 150; i++) px.push(200, 30, 90, 255);
  const c = logoColors(px);
  assert.equal(c.length, 1);
  assert.match(c[0], /^#[0-9a-f]{6}$/);
  assert.deepEqual(logoColors([255, 255, 255, 255, 0, 0, 0, 255]), []);
});

test("sin género para el cliente", () => {
  assert.equal(neutral("¿Lista para relajarte? Reservá"), "¿Querés relajarte? Reservá");
  assert.equal(neutral("Bienvenida a tu spa"), "Te damos la bienvenida a tu spa");
  assert.equal(neutral("Estamos listos"), "Estamos listos");
});
