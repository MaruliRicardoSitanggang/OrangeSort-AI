import test from "node:test";
import assert from "node:assert/strict";
import { photoPoint, reference } from "../src/utils/calibration.js";

const size = { width: 899, height: 1599 };
const marks = [{ x: 467, y: 1067 }, { x: 467, y: 547 }];

test("skala pada foto asli tidak berubah saat pratinjau diperkecil atau bergeser", () => {
  for (const ratio of [1, 0.5, 0.23]) {
    const rect = { left: 28, top: 92, width: size.width * ratio, height: size.height * ratio };
    const points = marks.map(({ x, y }) => photoPoint(28 + x * ratio, 92 + y * ratio, rect, size));
    const { px, cm, ready } = reference(points, "10", size.width);
    assert.ok(ready);
    assert.ok(Math.abs(px / cm - 52) < 1e-8);
    assert.equal(((0.553235 - 0.083042) * size.width * cm / px).toFixed(2), "8.13");
  }
});

test("ruas miring, arah terbalik, dan input koma desimal", () => {
  const points = [{ x: 30, y: 40 }, { x: 0, y: 0 }];
  for (const pair of [points, points.toReversed()]) {
    assert.deepEqual(reference(pair, "2,5", 200), { ready: true, cm: 2.5, px: 50, error: "" });
  }
});

test("batasi titik ke foto jika pengguna menyeret ke luar", () => {
  const rect = { ...size, left: 0, top: 0 };
  assert.deepEqual(photoPoint(-10, 2000, rect, size), { x: 0, y: size.height });
});

test("acuan harus lengkap, cukup jauh, dan sesuai batas backend", () => {
  for (const input of ["", "0", "-1", "1..2", "1e2", "1001", "NaN", "0,001"]) {
    assert.equal(reference(marks, input, size.width).ready, false);
  }
  for (const points of [[], [marks[0]], [marks[0], marks[0]], [{x:1,y:1},{x:2,y:1}]]) {
    assert.equal(reference(points, "10", size.width).ready, false);
  }
  assert.equal(reference(marks, "10", 400).ready, false);
});
