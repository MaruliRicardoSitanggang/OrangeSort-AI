import Calibration from "../components/Calibration";
import CameraCapture from "../components/CameraCapture";
import { useState, useEffect, useRef } from "react";
import {
  UploadCloud,
  Camera,
  ScanLine,
  Citrus,
  Leaf,
  Contrast,
  CheckCircle,
  CircleAlert,
  Trash2,
  Info,
  LoaderCircle,
} from "lucide-react";

import { FruitMetrics } from "../components/FruitMetrics";
import { checkReadback } from "../utils/detectionUtils";
import { API_BASE_URL, detectOrange } from "../services/aiService";

const categoryColors = {
  Mentah: "#16a34a",
  "Setengah Matang": "#ca8a04",
  Matang: "#f97316",
  Busuk: "#dc2626",
};

const resultItems = [
  {
    title: "Total Jeruk",
    key: "total",
    icon: Citrus,
    color: "#475569",
  },
  {
    title: "Jeruk Matang",
    key: "Matang",
    icon: CheckCircle,
    color: "#f97316",
  },
  {
    title: "Jeruk Setengah Matang",
    key: "Setengah Matang",
    icon: Contrast,
    color: "#ca8a04",
  },
  {
    title: "Jeruk Mentah",
    key: "Mentah",
    icon: Leaf,
    color: "#16a34a",
  },
  {
    title: "Jeruk Busuk",
    key: "Busuk",
    icon: CircleAlert,
    color: "#dc2626",
  },
];

export default function Detection({ onSaved, records, loadingData, dataError }) {
  const [image, setImage] = useState(null);
  const [calibration, setCalibration] = useState(null);
  const [preview, setPreview] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const busyRef = useRef(false);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleFile = (file) => {
    if (!file || busyRef.current) return;

    setImage(null);
    setPreview("");
    setCalibration(null);
    setResult(null);
    setMessage("");
    setError("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Gunakan gambar JPG, PNG, atau WEBP.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Ukuran gambar maksimal 10 MB.");
      return;
    }

    setImage(file);
    setPreview(URL.createObjectURL(file));
    setCameraOpen(false);
  };

  const resetImage = () => {
    if (busyRef.current) return;

    setImage(null);
    setPreview("");
    setCalibration(null);
    setMessage("");
    setError("");
    setResult(null);
    setCameraOpen(false);
  };

  const handleDetection = async () => {
    if (!image || busyRef.current || result || cameraOpen) return;

    busyRef.current = true;
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const data = await detectOrange(image, calibration);

      if (!data.success) {
        throw new Error("Deteksi gagal.");
      }

      setResult(data);

      setMessage(
        data.saved
          ? "Deteksi selesai."
          : data.message || "Tidak ada jeruk terdeteksi."
      );

      if (data.saved) {
        onSaved?.();
      }
    } catch (err) {
      setError(
        err.message || "Gagal menghubungi backend."
      );
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  };

  const verification = !result?.saved ? null
    : loadingData ? "Memeriksa riwayat di Supabase…"
    : dataError ? "Riwayat tidak dapat dibaca. Penyimpanan belum terverifikasi."
    : checkReadback(result, records);

  return (
    <div className="detection-page">
      <div className="page-heading">
        <span className="eyebrow">
          AI OBJECT DETECTION
        </span>

        <h1>Deteksi Kualitas Jeruk</h1>

        <p>
          Unggah foto buah jeruk untuk mengetahui
          kategori akhir berdasarkan YOLOv8n dan warna kulit.
        </p>
      </div>

      <div className="detection-grid">
        <section className="content-card">
          <h3>Input Gambar</h3>
          {import.meta.env.DEV && (
            <p className="fruit-note">
              API aktif · <a href={API_BASE_URL + "/health"} target="_blank"
                rel="noreferrer">{API_BASE_URL}</a>
            </p>
          )}

          <p className="card-description">
            Untuk mengukur diameter, sertakan penggaris di samping jeruk.
          </p>

          <div
            className="upload-area"
            onDragOver={(event) =>
              event.preventDefault()
            }
            onDrop={(event) => {
              event.preventDefault();
              if (!cameraOpen) {
                handleFile(event.dataTransfer.files[0]);
              }
            }}
          >
            {preview ? (
              result ? (
                <div
                  className="ai-preview-frame"
                  style={{
                    maxWidth: `${
                      360 *
                      result.image_width /
                      result.image_height
                    }px`,
                  }}
                >
                  <img
                    src={preview}
                    alt="Hasil deteksi buah jeruk"
                    className="ai-preview-image"
                  />

                  {result.detections.map((item, index) => {
                    const box = item.bounding_box;
                    const color =
                      categoryColors[item.kategori];

                    return (
                      <div
                        key={item.id}
                        className="ai-bounding-box"
                        style={{
                          left: `${box.x1 * 100}%`,
                          top: `${box.y1 * 100}%`,
                          width: `${
                            (box.x2 - box.x1) * 100
                          }%`,
                          height: `${
                            (box.y2 - box.y1) * 100
                          }%`,
                          borderColor: color,
                        }}
                      >
                        <span
                          className="ai-box-label"
                          style={{
                            backgroundColor: color,
                          }}
                        >
                          #{index + 1} · {item.kategori}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <img
                  src={preview}
                  alt="Preview buah jeruk"
                  className="image-preview"
                />
              )
            ) : (
              <div className="upload-placeholder">
                <UploadCloud size={55} />
                <h3>Unggah Foto Jeruk</h3>
                <p>Seret dan lepaskan gambar di sini</p>
                <small>
                  JPG, PNG, WEBP · Maksimal 10 MB
                </small>
              </div>
            )}
          </div>

          {image && (
            <div className="selected-file">
              <span>{image.name}</span>

              <button
                className="delete-button"
                onClick={resetImage}
                disabled={loading}
                aria-label="Hapus gambar"
              >
                <Trash2 size={18} />
              </button>
            </div>
          )}

          {preview && (
            <Calibration key={preview} preview={preview} value={calibration}
              onChange={setCalibration} locked={loading || cameraOpen} readOnly={!!result} />
          )}

          <div className="upload-actions">
            <label className="outline-button">
              <UploadCloud size={19} />
              Upload Foto

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden-input"
                disabled={loading || cameraOpen}
                onChange={(event) => {
                  handleFile(event.target.files[0]);
                  event.target.value = "";
                }}
              />
            </label>

            <button
              type="button"
              className="outline-button"
              disabled={loading || cameraOpen}
              onClick={() => setCameraOpen(true)}
            >
              <Camera size={19} />
              Ambil Foto
            </button>
          </div>

          {cameraOpen && (
            <CameraCapture
              onCapture={handleFile}
              onClose={() => setCameraOpen(false)}
            />
          )}

          <button
            type="button"
            className="detect-button"
            disabled={!image || loading || !!result || cameraOpen}
            onClick={handleDetection}
          >
            {loading ? (
              <LoaderCircle
                size={21}
                className="ai-spinner"
              />
            ) : (
              <ScanLine size={21} />
            )}

            {loading
              ? "Sedang Mendeteksi..."
              : result
              ? "Deteksi Selesai"
              : "Mulai Deteksi"}
          </button>

          {result && (
            <button
              className="outline-button ai-reset-button"
              onClick={resetImage}
            >
              Deteksi Gambar Baru
            </button>
          )}

          {message && (
            <div
              className="info-message ai-success"
              role="status"
            >
              <CheckCircle size={20} />
              <p>{message}</p>
            </div>
          )}

          {verification && (
            <p className="fruit-note" role="status">{verification}</p>
          )}

          {error && (
            <div
              className="info-message ai-error"
              role="alert"
            >
              <CircleAlert size={20} />
              <p>{error}</p>
            </div>
          )}
        </section>

        <section className="content-card">
          <h3>Hasil Deteksi AI</h3>

          <p className="card-description">
            Ringkasan hasil klasifikasi buah jeruk
          </p>

          <div className="result-list">
            {resultItems.map(
              ({ title, key, icon: Icon, color }) => (
                <div
                  className="result-item"
                  key={key}
                >
                  <div
                    className="result-icon"
                    style={{
                      color,
                      background: `${color}15`,
                    }}
                  >
                    <Icon size={23} />
                  </div>

                  <span>{title}</span>

                  <strong style={{ color }}>
                    {!result
                      ? "—"
                      : key === "total"
                      ? result.total_jeruk
                      : result.counts[key] ?? 0}
                  </strong>
                </div>
              )
            )}
          </div>

          {loading ? (
            <div className="empty-result">
              <LoaderCircle
                size={38}
                className="ai-spinner"
              />
              <h4>Memproses Gambar</h4>
              <p>Model AI sedang mendeteksi buah jeruk.</p>
            </div>
          ) : result ? (
            <div className="ai-detail-result">
              <h4>Detail Hasil Deteksi</h4>
              {result.detections.length > 0 && (
                <p className="card-description">
                  Confidence mengacu pada prediksi awal YOLO. Analisis warna
                  dapat mengubah kategori akhir.
                </p>
              )}

              {result.detections.length === 0 && (
                <p>Tidak ada jeruk terdeteksi.</p>
              )}

              {result.detections.map((item, index) => (
                <div
                  className="ai-detail-item"
                  key={item.id}
                >
                  <div className="ai-detail-heading">
                    <span>Jeruk {index + 1}</span>

                    <strong
                      style={{
                        color:
                          categoryColors[item.kategori],
                      }}
                    >
                      {item.kategori}
                    </strong>
                  </div>

                  <FruitMetrics item={item} calibrated={!!calibration} />
                  {calibration && item.diameter_cm == null && (
                    <p className="fruit-note">Pastikan kedua sisi jeruk terlihat utuh dan coba lagi.</p>
                  )}
                </div>
              ))}

              <div className="ai-processing-time">
                <Info size={16} />
                Waktu proses:{" "}
                {result.processing_time_ms} ms
              </div>
            </div>
          ) : (
            <div className="empty-result">
              <ScanLine size={38} />
              <h4>Belum Ada Hasil Deteksi</h4>
              <p>
                Unggah foto dan klik Mulai Deteksi
                untuk melihat hasil AI.
              </p>
            </div>
          )}
        </section>
      </div>

      <section className="content-card detection-guide">
        <h3>Panduan Pengambilan Gambar</h3>

        <div className="guide-grid">
          <div>
            <Camera size={26} />
            <h4>Pencahayaan yang Baik</h4>
            <p>
              Pastikan seluruh buah terlihat dengan jelas.
            </p>
          </div>

          <div>
            <Citrus size={26} />
            <h4>Posisi Buah</h4>
            <p>Hindari buah yang saling menutupi.</p>
          </div>

          <div>
            <ScanLine size={26} />
            <h4>Gambar Berkualitas</h4>
            <p>
              Gunakan foto yang tajam dan tidak buram.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
