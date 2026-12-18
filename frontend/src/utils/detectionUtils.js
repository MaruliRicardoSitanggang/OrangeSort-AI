
export function hasRGB(item) {
  return [item.red, item.green, item.blue].every(
    (v) => Number.isInteger(v) && v >= 0 && v <= 255
  );
}

// Bandingkan respons deteksi dengan hasil SELECT setelah penyimpanan.
export function checkReadback(result, records) {
  const rows = new Map(records.map((row) => [row.id, row]));
  if (result.detections.some((item) => !hasRGB(item))) {
    return "Backend belum mengirim RGB. Periksa alamat API dan versi backend.";
  }
  const fields = ["kategori", "red", "green", "blue", "hue", "yolo_category",
    "diameter_cm", "ukuran"];
  for (const item of result.detections) {
    const saved = rows.get(item.id);
    if (!saved || saved.batchId !== result.batch_id) {
      return "Hasil belum ditemukan di riwayat. Periksa koneksi dan proyek Supabase.";
    }
    if (fields.some((key) => saved[key] !== item[key])) {
      return "Data di Supabase berbeda dari hasil deteksi. Periksa detail riwayat.";
    }
  }
  return "Terverifikasi di Supabase. Data setiap jeruk cocok dengan hasil deteksi.";
}

export function exportDetections(records) {
  const headers = [
    "ID Deteksi",
    "Kategori akhir",
    "Prediksi awal YOLO",
    "Confidence YOLO (%)",
    "Red", "Green", "Blue", "Hue (derajat)",
    "Diameter (cm)", "Ukuran",
    "Waktu Deteksi",
  ];

  const escapeCell = (value) =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const rows = records.map((item) => [
    item.id,
    item.kategori,
    item.yolo_category,
    item.confidence,
    item.red, item.green, item.blue, item.hue,
    item.diameter_cm, item.ukuran,
    item.waktu,
  ]);

  const csv = [headers, ...rows]
    .map((row) =>
      row.map(escapeCell).join(",")
    )
    .join("\r\n");

  const blob = new Blob(
    ["\uFEFF", csv],
    {
      type: "text/csv;charset=utf-8;",
    }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  const date = new Date().toLocaleDateString(
    "sv-SE",
    { timeZone: "Asia/Jakarta" }
  );

  link.href = url;
  link.download = `laporan-orangesort-${date}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}
