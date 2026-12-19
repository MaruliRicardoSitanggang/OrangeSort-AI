import { hasRGB } from "../utils/detectionUtils";
import "../styles/fruitMetrics.css";

const format = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function ColorReading({ item }) {
  if (!hasRGB(item)) return <span className="fruit-muted">Belum tercatat</span>;
  const values = [item.red, item.green, item.blue].join(", ");
  return (
    <span className="fruit-reading">
      <i aria-hidden="true" style={{ backgroundColor: `rgb(${values})` }} />
      {values}
    </span>
  );
}

export function HueReading({ item }) {
  if (item.hue == null) {
    return <span className="fruit-muted">{hasRGB(item) ? "Tidak terukur" : "—"}</span>;
  }
  return <>{format.format(item.hue)}°</>;
}

export function FruitMetrics({ item, calibrated = false }) {
  return (
    <dl className="fruit-metrics">
      <div><dt>Warna kulit (RGB)</dt><dd><ColorReading item={item} /></dd></div>
      <div><dt>Hue</dt><dd><HueReading item={item} /></dd></div>
      <div><dt>Prediksi awal YOLO</dt><dd>{item.yolo_category ?? "Belum tercatat"}</dd></div>
      <div><dt>Confidence YOLO</dt><dd>{format.format(item.confidence)}%</dd></div>
      <div><dt>{calibrated ? "Estimasi diameter" : "Diameter"}</dt><dd>{item.diameter_cm == null
        ? (calibrated ? "Tidak terukur" : "Belum dikalibrasi") : `${format.format(item.diameter_cm)} cm`}</dd></div>
      <div><dt>Ukuran</dt><dd>{item.ukuran ?? "—"}</dd></div>
    </dl>
  );
}
