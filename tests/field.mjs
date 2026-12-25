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

import { energy, wavelength, offshore, fromAngle, tide } from "../field.ts";
import { areas, areaFor } from "../coast.ts";
assert.equal(areas.length, 10);
for (const area of areas) assert.equal(areaFor(area.point), area);
assert.ok(Math.abs(energy(1 / 0.3048) - 0.62845) < 0.0001);
assert.equal(energy(6), energy(3) * 4);
assert.ok(Math.abs(wavelength(8) - 99.92) < 0.1);
// Check a real open-water location, including absence of a swell partition.
const ref = areas[1].reference;
const marine = {
  marine: [
    [
      ...ref,
      0,
      [8, 7],
      [120, 140],
      [9, 9],
      [46, 46],
      [5, null],
      [90, null],
      [11, null],
    ],
  ],
};
assert.equal(offshore(marine, 0, ref, true).value, 5);
assert.equal(offshore(marine, 0, ref, false).value, 8);
assert.equal(offshore(marine, 0, ref, true).extra, 11);
assert.equal(fromAngle(offshore(marine, 0, ref, true)), 90);
assert.equal(offshore(marine, 0, areas[6].reference, true), undefined);
assert.equal(offshore(marine, 3600, ref, true), undefined);
assert.equal(field(marine, 0, 5)(...ref).value, 5);
assert.equal(field(marine, 0, 2)(...ref).value, 11);
assert.ok(Math.abs(field(marine, 0, 6)(...ref).value - energy(5)) < 1e-8);
assert.equal(field(marine, 3600, 5)(...ref), undefined);
assert.ok(
  Math.abs(
    tide(
      [
        [0, "L", -1],
        [21600, "H", 11],
      ],
      10800,
    ) - 5,
  ) < 0.0001,
);
