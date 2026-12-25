import { field, project, invert, bearing, format } from "../field.ts";
import assert from "node:assert/strict";
for (const p of [
  [-70.661, 42.61],
  [-70.6, 42.75],
]) {
  const q = invert(...project(...p));
  assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-10);
}
const d = {
  x: 0,
  y: 0,
  w: 2,
  h: 2,
  dx: 1,
  dy: 1,
  frames: [
    [0, [100, 0, 0, 0, 0, 0, null, null]],
    [10800, [0, 100, 0, 0, 0, 0, null, null]],
  ],
};
assert.equal(field(d, 0, 0)(0, 0).value, 1);
assert.equal(field(d, 0, 0)(0.95, 0.95), undefined);
const s = field(d, 3600, 0)(0, 0);
assert.ok(Math.abs(s.u - 2 / 3) < 1e-8);
assert.equal(bearing(1, 0), 90);
assert.equal(bearing(0, 1), 0);
assert.equal(bearing(-1, 0), 270);
const wind = field({ wind: [[0, 0, 0, [7], [90], [10]]] }, 0, 3)(0, 0);
assert.equal(bearing(wind.u, wind.n), 270);
assert.equal(
  format(Date.UTC(2026, 2, 8, 7) / 1000, { hour: "numeric" }),
  "3 AM",
);
