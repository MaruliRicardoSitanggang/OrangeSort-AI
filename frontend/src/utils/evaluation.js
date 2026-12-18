export const classes = ["Mentah", "Setengah Matang", "Matang"];
export const outside = ["Busuk", "Tidak terdeteksi", "Deteksi ganda"];
export const target = 10;

export function summarizeTests(rows) {
  const matrix = classes.map(() => [0, 0, 0]);
  const totals = [0, 0, 0];
  const other = classes.map(() => [0, 0, 0]);
  let correct = 0;
  for (const row of rows) {
    const i = classes.indexOf(row.actual);
    const j = classes.indexOf(row.predicted);
    if (i < 0) throw new Error("Kategori aktual tidak dikenal.");
    totals[i]++;
    if (j >= 0) {
      matrix[i][j]++;
      if (i === j) correct++;
    } else {
      const k = outside.indexOf(row.predicted);
      if (k < 0) throw new Error("Prediksi tidak dikenal.");
      other[i][k]++;
    }
  }
  return {
    matrix, totals, other, correct,
    failed: rows.length - correct,
    progress: totals.reduce((n, v) => n + Math.min(target, v), 0),
    accuracy: rows.length ? 100 * correct / rows.length : null,
  };
}

export function reportCSV(rows) {
  const lines = [
    ["Kode", "Aktual", "Prediksi akhir", "Hasil", "Prediksi YOLO",
      "Confidence YOLO (%)", "R", "G", "B", "Hue (derajat)", "Waktu (UTC)", "ID"],
    ...rows.map((r) => [r.sample_code, r.actual, r.predicted,
      r.actual === r.predicted ? "Benar" : "Salah", r.yolo_category,
      r.confidence, r.red, r.green, r.blue, r.hue, new Date(r.created_at).toISOString(), r.id]),
  ];
  const quote = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  return "\uFEFF" + lines.map((row) => row.map(quote).join(",")).join("\r\n");
}

export function downloadTests(rows) {
  const url = URL.createObjectURL(new Blob([reportCSV(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "OrangeSort-pengujian-" + new Date().toISOString().slice(0,10) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
