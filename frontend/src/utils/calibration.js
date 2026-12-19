// Titik disimpan dalam piksel foto asli, terlepas dari ukuran pratinjau.
export function photoPoint(x, y, rect, size) {
  const clamp = (n, max) => Math.max(0, Math.min(max, n));
  return {
    x: clamp((x - rect.left) * size.width / rect.width, size.width),
    y: clamp((y - rect.top) * size.height / rect.height, size.height),
  };
}

export function reference(points, length, width) {
  const cm = Number(length.trim().replace(",", "."));
  const px = points.length === 2
    ? Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y)
    : null;
  let error = "";
  if (!/^\d*([.,]\d+)?$/.test(length.trim()) || !(cm >= 0.01 && cm <= 1000)) {
    error = "Isi panjang dari 0,01 hingga 1.000 cm.";
  } else if (px != null && !(px >= 10)) {
    error = "Dua titik terlalu dekat. Pilih jarak minimal 10 piksel.";
  } else if (px > width) {
    // API membatasi referensi_px hingga lebar foto yang sudah dikoreksi EXIF.
    error = "Jarak melebihi lebar foto. Pilih ruas yang lebih pendek dan sesuaikan panjangnya.";
  }
  return { cm, px, error, ready: !error && px != null };
}
