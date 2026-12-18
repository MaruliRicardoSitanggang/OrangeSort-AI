import test from "node:test";
import assert from "node:assert/strict";
import { summarizeTests, classes, reportCSV } from "../src/utils/evaluation.js";

const samples = () => classes.flatMap(actual => Array.from({ length: 10 }, () => ({
  actual, predicted: actual, created_at: "2026-12-01T09:00:00Z",
})));

test("Belum ada sampel berarti akurasi belum tersedia", () => {
  assert.equal(summarizeTests([]).accuracy, null);
});
test("Kelebihan satu kategori tidak menutup kekurangan kategori lain", () => {
  const rows = samples();
  rows[29] = rows[0];
  assert.equal(summarizeTests(rows).progress, 29);
});
test("Prediksi di luar matriks tetap masuk penyebut akurasi", () => {
  const rows = samples();
  rows[0].predicted = "Matang";
  rows[1].predicted = "Busuk";
  rows[11].predicted = "Tidak terdeteksi";
  rows[21].predicted = "Deteksi ganda";
  const s = summarizeTests(rows);
  assert.deepEqual(s.matrix, [[8,0,1],[0,9,0],[0,0,9]]);
  assert.deepEqual(s.other, [[1,0,0],[0,1,0],[0,0,1]]);
  assert.equal(s.progress, 30);
  assert.equal(s.failed, 4);
  assert.equal(s.accuracy, 26 / 30 * 100);
  assert.equal(reportCSV(rows).split("\r\n").length, 31);
});
