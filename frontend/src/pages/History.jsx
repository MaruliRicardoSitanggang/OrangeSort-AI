import { ColorReading, HueReading, FruitMetrics } from "../components/FruitMetrics";
import DetectionImage from "../components/DetectionImage";
import { useState } from "react";

import {
  Search,
  Download,
  Eye,
  Trash2,
  History as HistoryIcon,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { summarizeDetections } from "../data/detectionStats";
import { exportDetections } from "../utils/detectionUtils";

export default function History({ records, onDelete }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const [selectedId, setSelectedId] = useState(null);
  const [page, setPage] = useState(1);

  const { total, qualityData } = summarizeDetections(records);

  const filtered = records.filter((item) => {
    const matchSearch = `${item.id} ${item.kategori} ${item.waktu}`
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchCategory =
      category === "Semua" || item.kategori === category;

    return matchSearch && matchCategory;
  });

  const pageSize = 10;
  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);

  const visibleRecords = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const selected = records.find(
    (item) => item.id === selectedId
  );

 
const handleDelete = async (id) => {
  const confirmed = window.confirm(
    "Apakah Anda yakin ingin menghapus hasil deteksi ini?"
  );

  if (!confirmed) return;

  const deleted = await onDelete(id);

  if (deleted && selectedId === id) {
    setSelectedId(null);
  }
};


  return (
    <div className="history-page">
      <div className="page-heading">
        <span className="eyebrow">DETECTION HISTORY</span>
        <h1>Riwayat Deteksi</h1>

        <p>
          Kelola dan pantau seluruh riwayat penyortiran
          buah jeruk.
        </p>
      </div>

     

      <section className="stats-grid">
        <div className="stat-card">
          <p>Total Riwayat</p>
          <h2>{total}</h2>
          <small>Buah jeruk</small>
        </div>

        {qualityData.map((item) => (
          <div className="stat-card" key={item.name}>
            <p>Jeruk {item.name}</p>

            <h2 style={{ color: item.color }}>
              {item.value}
            </h2>

            <small>Buah jeruk</small>
          </div>
        ))}
      </section>

      <section className="content-card history-card">
        <div className="card-heading">
          <div>
            <h3>Daftar Hasil Deteksi</h3>

            <p className="card-description">
              Menampilkan {filtered.length} data
            </p>
          </div>

          <button
            className="export-button"
            disabled={!filtered.length}
            onClick={() => exportDetections(filtered)}
          >
            <Download size={18} />
            Export CSV
          </button>
        </div>

        <div className="history-toolbar">
          <div className="search-box">
            <Search size={19} />

            <input
              type="text"
              aria-label="Cari riwayat"
              placeholder="Cari ID, kategori, atau tanggal..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="filter-select"
            aria-label="Filter kategori"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
          >
            <option value="Semua">Semua Kategori</option>
            <option value="Matang">Matang</option>
            <option value="Setengah Matang">Setengah Matang</option>
            <option value="Mentah">Mentah</option>
            <option value="Busuk">Busuk</option>
          </select>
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
                <th>Waktu Deteksi</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              {visibleRecords.map((item) => (
                <tr key={item.id}>
                  <td>#{item.id}</td>

                  <td>
                    <span
                      className={`status-pill ${item.kategori.toLowerCase()}`}
                    >
                      {item.kategori}
                    </span>
                  </td>

                  <td><ColorReading item={item} /></td>
                  <td><HueReading item={item} /></td>
                  <td>{item.yolo_category ?? "—"}</td>
                  <td>{item.confidence}%</td>
                  <td>{item.waktu}</td>

                  <td>
                    <div className="table-actions">
                      <button
                        className="action-button view"
                        title="Lihat detail"
                        aria-label={`Lihat ${item.id}`}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <Eye size={17} />
                      </button>

                      <button
                        className="action-button remove"
                        title="Hapus data"
                        aria-label={`Hapus ${item.id}`}
                        onClick={() => handleDelete(item.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!filtered.length && (
            <div className="empty-state">
              <HistoryIcon size={42} />
              <h3>Tidak Ada Data</h3>
              <p>Coba ubah kata kunci atau filter kategori.</p>
            </div>
          )}
        </div>

        <div className="pagination">
          <span>
            Halaman {currentPage} dari {totalPages}
          </span>

          <div className="table-actions">
            <button
              className="action-button view"
              aria-label="Halaman sebelumnya"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft size={19} />
            </button>

            <button
              className="action-button view"
              aria-label="Halaman berikutnya"
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
      </section>

      {selected && (
        <section className="content-card detail-card">
          <div className="card-heading">
            <h3>Detail #{selected.id}</h3>

            <button
              className="action-button view"
              aria-label="Tutup detail"
              onClick={() => setSelectedId(null)}
            >
              <X size={20} />
            </button>
          </div>

          <div className="detail-grid">
            <div>
              <p>ID Deteksi</p>
              <strong>{selected.id}</strong>
            </div>

            <div>
              <p>Kategori</p>

              <span
                className={`status-pill ${selected.kategori.toLowerCase()}`}
              >
                {selected.kategori}
              </span>
            </div>


            <div>
              <p>Waktu Deteksi</p>
              <strong>{selected.waktu}</strong>
            </div>
          </div>


          <FruitMetrics item={selected} />

        <div className="history-image-section">
        <h3>Foto Hasil Deteksi</h3>

        <p className="card-description">
            Dokumentasi gambar buah jeruk.
        </p>

        <DetectionImage
            imagePath={selected.imagePath}
            key={selected.imagePath || selected.id}
        />
        </div>

        </section>
      )}
    </div>
  );
}
