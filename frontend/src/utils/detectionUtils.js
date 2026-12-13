
export function exportDetections(records) {
  const headers = [
    "ID Deteksi",
    "Kategori",
    "Confidence (%)",
    "Waktu Deteksi",
  ];

  const escapeCell = (value) =>
    `"${String(value).replace(/"/g, '""')}"`;

  const rows = records.map((item) => [
    item.id,
    item.kategori,
    item.confidence,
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
