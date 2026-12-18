
import { Download, ChartNoAxesCombined } from "lucide-react";

import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import { summarizeDetections } from "../data/detectionStats";
import { ColorReading, HueReading } from "../components/FruitMetrics";
import { exportDetections, hasRGB } from "../utils/detectionUtils";

export default function Reports({ records }) {
  const { total, qualityData, weeklyData } =
    summarizeDetections(records);

  const percentage = (value) =>
    total ? ((value / total) * 100).toFixed(1) : "0.0";

  const matang = qualityData.find(
    (item) => item.name === "Matang"
  ).value;

  const busuk = qualityData.find(
    (item) => item.name === "Busuk"
  ).value;

  const colorRows = records.filter(hasRGB);
  const averageConfidence = total
    ? (
        records.reduce(
          (sum, item) => sum + item.confidence,
          0
        ) / total
      ).toFixed(1)
    : "0.0";

  return (
    <div className="reports-page">
      <div className="page-heading">
        <span className="eyebrow">ANALYTICS & REPORTING</span>

        <h1>Statistik dan Laporan</h1>

        <p>
          Analisis hasil penyortiran dan distribusi
          kondisi buah jeruk.
        </p>
      </div>


      <section className="stats-grid">
        <div className="stat-card">
          <p>Total Jeruk</p>
          <h2>{total}</h2>
          <small>Total catatan</small>
        </div>

        <div className="stat-card">
          <p>Persentase Matang</p>
          <h2 style={{ color: "#f97316" }}>
            {percentage(matang)}%
          </h2>
          <small>Distribusi kategori</small>
        </div>

        <div className="stat-card">
          <p>Persentase Busuk</p>
          <h2 style={{ color: "#dc2626" }}>
            {percentage(busuk)}%
          </h2>
          <small>Distribusi kategori</small>
        </div>

        <div className="stat-card">
          <p>Rata-rata confidence YOLO</p>
          <h2 style={{ color: "#15803d" }}>
            {averageConfidence}%
          </h2>
          <small>Skor prediksi awal</small>
        </div>
      </section>

      <section className="charts-grid">
        <div className="content-card">
          <h3>Tren Deteksi Mingguan</h3>

          <p className="card-description">
            Aktivitas deteksi selama tujuh hari terakhir
          </p>

          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={weeklyData}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis dataKey="hari" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />

              <Line
                type="monotone"
                dataKey="matang"
                name="Matang"
                stroke="#f97316"
                strokeWidth={3}
              />

              <Line
                type="monotone"
                dataKey="setengah"
                name="Setengah Matang"
                stroke="#ca8a04"
                strokeWidth={3}
              />

              <Line
                type="monotone"
                dataKey="mentah"
                name="Mentah"
                stroke="#16a34a"
                strokeWidth={3}
              />

              <Line
                type="monotone"
                dataKey="busuk"
                name="Busuk"
                stroke="#dc2626"
                strokeWidth={3}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="content-card">
          <h3>Distribusi Kualitas</h3>

          <p className="card-description">
            Perbandingan jumlah setiap kategori
          </p>

          {total > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={qualityData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="48%"
                  outerRadius="72%"
                  paddingAngle={3}
                >
                  {qualityData.map((item) => (
                    <Cell
                      key={item.name}
                      fill={item.color}
                    />
                  ))}
                </Pie>

                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state">
              Belum ada data.
            </div>
          )}
        </div>
      </section>

      <section className="content-card recent-card">
        <h3>Ringkasan Kualitas Jeruk</h3>

        <p className="card-description">
          Distribusi jumlah berdasarkan kategori
        </p>

        <div className="quality-progress-list">
          {qualityData.map((item) => (
            <div className="quality-progress" key={item.name}>
              <div className="progress-heading">
                <strong>Jeruk {item.name}</strong>

                <span>
                  {item.value} buah · {percentage(item.value)}%
                </span>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${percentage(item.value)}%`,
                    background: item.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="content-card fruit-report">
        <h3>Pengukuran warna</h3>
        <p className="card-description">
          {colorRows.length} dari {total} jeruk memiliki data RGB.
          {colorRows.length > 0 && " Tabel menampilkan hingga lima pengukuran terbaru."}
        </p>
        {colorRows.length > 0 && (
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr>
                <th>Waktu</th><th>RGB</th><th>Hue</th><th>Prediksi YOLO</th><th>Kategori akhir</th>
              </tr></thead>
              <tbody>
                {colorRows.slice(0, 5).map((item) => (
                  <tr key={item.id}>
                    <td>{item.waktu}</td>
                    <td><ColorReading item={item} /></td>
                    <td><HueReading item={item} /></td>
                    <td>{item.yolo_category ?? "—"}</td>
                    <td>{item.kategori}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="content-card report-download">
        <div className="report-download-info">
          <ChartNoAxesCombined size={36} />

          <div>
            <h3>Unduh Laporan Deteksi</h3>

            <p>
              Unduh semua hasil termasuk RGB, Hue dan prediksi YOLO. Kolom tanpa pengukuran dibiarkan kosong.
            </p>
          </div>
        </div>

        <button
          className="export-button"
          disabled={!total}
          onClick={() => exportDetections(records)}
        >
          <Download size={19} />
          Unduh Laporan
        </button>
      </section>
    </div>
  );
}
