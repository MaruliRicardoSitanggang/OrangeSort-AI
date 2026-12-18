import { ColorReading, HueReading } from "../components/FruitMetrics";
import {
  Citrus,
  CheckCircle,
  Leaf,
  Contrast,
  CircleAlert,
  ScanLine,
  ArrowRight,
} from "lucide-react";

import { Link } from "react-router-dom";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import { summarizeDetections } from "../data/detectionStats";


export default function Dashboard({ records }) {
  const { total, qualityData, weeklyData } =
    summarizeDetections(records);

  const recentDetections = records.slice(0, 5);

  const statistics = [
    {
      title: "Total Jeruk",
      value: total,
      icon: Citrus,
      color: "#475569",
    },
    {
      title: "Jeruk Matang",
      value: qualityData[0].value,
      icon: CheckCircle,
      color: "#f97316",
    },
    {
      title: "Jeruk Setengah Matang",
      value: qualityData[1].value,
      icon: Contrast,
      color: "#ca8a04",
    },
    {
      title: "Jeruk Mentah",
      value: qualityData[2].value,
      icon: Leaf,
      color: "#16a34a",
    },
    {
      title: "Jeruk Busuk",
      value: qualityData[3].value,
      icon: CircleAlert,
      color: "#dc2626",
    },
  ];
  return (
    <div className="dashboard">
      <section className="welcome-banner">
        <span>SMART AGRICULTURE TECHNOLOGY</span>
        <h1>Selamat Datang di OrangeSort AI</h1>
        <p>Sistem pendeteksi kualitas buah jeruk berbasis Artificial Intelligence dan Cloud Computing.</p>
        <Link to="/detection" className="primary-button">
          <ScanLine size={18} /> Mulai Deteksi
        </Link>
      </section>

      <div className="section-heading">
        <h2>Ringkasan Deteksi</h2>
        <p>Statistik berdasarkan hasil deteksi</p>
      </div>

      <section className="stats-grid">
        {statistics.map(({ title, value, icon: Icon, color }) => (
          <div className="stat-card" key={title}>
            <div className="stat-icon" style={{ color }}>
              <Icon size={26} />
            </div>
            <p>{title}</p>
            <h2 style={{ color }}>{value}</h2>
            <small>Data hasil deteksi</small>
          </div>
        ))}
      </section>

      <section className="charts-grid">
        <div className="content-card">
          <h3>Aktivitas Deteksi</h3>
          <p className="card-description">Jumlah jeruk selama tujuh hari terakhir</p>
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={weeklyData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="hari" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="matang" name="Matang" fill="#f97316" radius={[5, 5, 0, 0]} />
              <Bar dataKey="setengah" name="Setengah Matang" fill="#ca8a04" radius={[5, 5, 0, 0]} />
              <Bar dataKey="mentah" name="Mentah" fill="#16a34a" radius={[5, 5, 0, 0]} />
              <Bar dataKey="busuk" name="Busuk" fill="#dc2626" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="content-card">
          <h3>Distribusi Kualitas</h3>
          <p className="card-description">Perbandingan jumlah setiap kategori</p>
          {total > 0 ? (
            <ResponsiveContainer width="100%" height={290}>
              <PieChart>
                <Pie data={qualityData} dataKey="value" nameKey="name" innerRadius="48%" outerRadius="72%" paddingAngle={3}>
                  {qualityData.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state">Belum ada data.</div>
          )}
        </div>
      </section>

      <section className="content-card recent-card">
        <div className="card-heading">
          <div>
            <h3>Riwayat Deteksi Terbaru</h3>
            <p className="card-description">Hingga lima jeruk terakhir yang tercatat di Supabase.</p>
          </div>
          <Link to="/history" className="text-link">
            Lihat Semua <ArrowRight size={16} />
          </Link>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID Deteksi</th>
                <th>Kategori akhir</th>
                <th>RGB</th>
                <th>Hue</th>
                <th>Prediksi YOLO</th>
                <th>Confidence YOLO</th>
                <th>Waktu</th>
              </tr>
            </thead>
            <tbody>
              {recentDetections.map((item) => (
                <tr key={item.id}>
                  <td>#{item.id}</td>
                  <td>
                    <span className={`status-pill ${item.kategori.toLowerCase()}`}>
                      {item.kategori}
                    </span>
                  </td>
                  <td><ColorReading item={item} /></td>
                  <td><HueReading item={item} /></td>
                  <td>{item.yolo_category ?? "—"}</td>
                  <td>{item.confidence}%</td>
                  <td>{item.waktu}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!recentDetections.length && (
            <div className="empty-state">Belum ada riwayat deteksi.</div>
          )}
        </div>
      </section>
    </div>
  );
}
