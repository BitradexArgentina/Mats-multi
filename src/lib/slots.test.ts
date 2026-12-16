import { strict as assert } from "node:assert";
import { test } from "node:test";
import { freeSlots, tzOffset, whenLabel, zonedMs } from "./slots.ts";

const tz = "America/Argentina/Buenos_Aires";
const config = { step: 30, lead: 0, ahead: 30, days: { "2": { on: true, from: "09:00", to: "12:00" } }, off: [] };

test("Buenos Aires está en UTC-3", () => {
  assert.equal(tzOffset(Date.UTC(2027, 2, 9, 12), tz), -180);
  assert.equal(new Date(zonedMs("2027-03-09", 9 * 60, tz)).toISOString(), "2027-03-09T12:00:00.000Z");
});

test("horarios libres respetan agenda, duración y turnos ocupados", () => {
  const now = Date.UTC(2027, 2, 1);
  const busy = [{ s: Date.UTC(2027, 2, 9, 13), e: Date.UTC(2027, 2, 9, 14), staff: null }]; // 10 a 11 hs
  const slots = freeSlots({ config, tz, key: "2027-03-09", duration: 60, busy, now });
  assert.deepEqual(slots, [9 * 60, 11 * 60]);
});

test("día cerrado o feriado no tiene horarios", () => {
  const now = Date.UTC(2027, 2, 1);
  assert.deepEqual(freeSlots({ config, tz, key: "2027-03-10", duration: 30, busy: [], now }), []);
  const off = { ...config, off: ["2027-03-09"] };
  assert.deepEqual(freeSlots({ config: off, tz, key: "2027-03-09", duration: 30, busy: [], now }), []);
});

test("etiqueta del turno", () => {
  assert.equal(whenLabel("2027-03-09T12:00:00Z", 60, tz), "Martes 9 de marzo · 09:00 a 10:00 h");
});
