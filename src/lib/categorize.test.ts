import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCategories } from "./categorize.ts";

test("lee rubro y categorías, y reutiliza las que ya existen", () => {
  const raw = "RUBRO: Uñas y manicura\n1 | uñas\n2 | **Pies**\n3 | General\n9 | Fuera";
  const r = parseCategories(raw, 3, ["Uñas"]);
  assert.equal(r.rubro, "Uñas y manicura");
  assert.deepEqual(r.cats, ["Uñas", "Pies", ""]);
});

test("acepta número con punto y deja vacío lo que falta", () => {
  const r = parseCategories("RUBRO: Barbería\n1. | Cortes", 2);
  assert.deepEqual(r.cats, ["Cortes", ""]);
});
