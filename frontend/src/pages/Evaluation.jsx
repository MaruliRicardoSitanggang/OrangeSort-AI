import { useEffect, useRef, useState } from "react";
import { Camera, Download, RefreshCw, ScanLine, Trash2, ImagePlus } from "lucide-react";
import CameraCapture from "../components/CameraCapture";
import { evaluateOrange } from "../services/aiService";
import { loadSamples, removeSample } from "../services/evaluationService";
import { classes, outside, target, summarizeTests, downloadTests } from "../utils/evaluation";
import "../styles/evaluation.css";

const goal = target * classes.length;
const dateFmt = Intl.DateTimeFormat("id-ID", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

function Matrix({ stats }) {
  const misses = stats.other.flat().reduce((n, v) => n + v, 0);
  return (
    <section className="content-card ev-matrix">
      <h3>Confusion Matrix 3 × 3</h3>
      <p>Baris menunjukkan kategori aktual, kolom menunjukkan prediksi akhir.</p>
      <table aria-label="Matriks klasifikasi">
        <thead><tr><th scope="col">Aktual ↓</th>
          {classes.map((c) => <th key={c} scope="col">{c}</th>)}
        </tr></thead>
        <tbody>{classes.map((c, i) => (
          <tr key={c}>
            <th scope="row">{c}</th>
            {stats.matrix[i].map((n,j) => (
              <td key={classes[j]} className={i === j ? "ev-diag" : n ? "ev-miss" : ""}>{n}</td>
            ))}
          </tr>
        ))}</tbody>
      </table>
      <div className="ev-legend"><span>Diagonal hijau = benar</span><b>Di luar matriks · {misses}</b></div>
      <p>Busuk, tidak terdeteksi, dan deteksi ganda tetap dihitung sebagai salah dalam akurasi.</p>
      {misses > 0 && (
        <details>
          <summary>Rincian hasil di luar matriks</summary>
          <table aria-label="Hasil di luar matriks">
            <thead><tr><th>Aktual</th>{outside.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{classes.map((c, i) => (
              <tr key={c}><th scope="row">{c}</th>
                {stats.other[i].map((n, j) => <td key={outside[j]}>{n}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </details>
      )}
    </section>
  );
}

function TestForm({ onSaved, disabled }) {
  const [code, setCode] = useState("");
  const [actual, setActual] = useState("");
  const [file, setFile] = useState(null);
  const [camera, setCamera] = useState(false);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [last, setLast] = useState(null);
  const lock = useRef(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(f) {
    if (!f) return;
    setCamera(false);
    setLast(null);
    setError("");
    setPreview("");
    if (!["image/jpeg","image/png","image/webp"].includes(f.type) || f.size > 10485760 || !f.size) {
      setFile(null);
      setError("Pilih foto JPG, PNG, atau WEBP berukuran maksimal 10 MB.");
      return;
    }
    setFile(f);
  }

  async function submit(event) {
    event.preventDefault();
    if (lock.current || disabled || !file || !actual || camera) return;
    lock.current = true;
    setRunning(true);
    setError("");
    setLast(null);
    try {
      const saved = await onSaved(file, actual, code.trim().toUpperCase());
      setLast(saved);
      setCode("");
      setActual("");
      setFile(null);
      setPreview("");
    } catch (err) {
      setError(err instanceof TypeError ? "Tidak dapat terhubung. Periksa backend dan muat ulang daftar sebelum mengulang." : err.message);
    } finally {
      lock.current = false;
      setRunning(false);
    }
  }

  return (
    <form className="content-card ev-form" onSubmit={submit}>
      <h3>Uji satu jeruk</h3>
      <p>Tentukan kategori sebelum pengujian. Gunakan satu buah berbeda di setiap foto.</p>
      <fieldset disabled={disabled}>
        <label htmlFor="sampleCode">Kode sampel</label>
        <input id="sampleCode" required maxLength={24} pattern="[A-Za-z0-9][A-Za-z0-9_\-]{0,23}"
          title="Awali dengan huruf atau angka. Boleh memakai tanda hubung dan garis bawah."
          placeholder="Contoh J001" value={code} onChange={(e) => setCode(e.target.value)} />
        <span id="actualLabel">Kategori aktual</span>
        <div role="group" aria-labelledby="actualLabel" className="ev-choices">
          {classes.map((c) => (
            <button key={c} type="button" aria-pressed={actual === c} onClick={() => setActual(c)}>{c}</button>
          ))}
        </div>
        {camera ? (
          <CameraCapture onClose={() => setCamera(false)} onCapture={pick} />
        ) : (
          <div className="ev-photo">
            <label>
              {file && preview ? <img src={preview} alt="Pratinjau sampel" /> : <ImagePlus size={23} />}
              <span>{file ? file.name : "Pilih foto"}</span>
              <input type="file" className="hidden-input" aria-label="Pilih foto sampel"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {pick(e.target.files[0]); e.target.value = "";}} />
            </label>
            <button type="button" onClick={() => setCamera(true)}><Camera size={18}/>Kamera</button>
          </div>
        )}
        <button className="ev-run" type="submit" disabled={!file || !code.trim() || !actual || camera || disabled}>
          <ScanLine size={19} />{running ? "Menguji…" : "Uji dan simpan"}
        </button>
      </fieldset>
      {error && <p className="ev-warning" role="alert">{error}</p>}
      {last && <p role="status" className={last.actual === last.predicted ? "ev-pass" : "ev-warning"}>
        <b>{last.sample_code} · {last.actual === last.predicted ? "Benar" : "Salah"}</b>
        <br/>Aktual {last.actual} · Prediksi {last.predicted}
      </p>}
      <p>Hasil disimpan terpisah dari Dashboard. Foto uji tidak disimpan. Simpan foto asli sesuai kode sampel.</p>
    </form>
  );
}

export default function Evaluation({ userId }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [wrongOnly, setWrongOnly] = useState(false);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    let active = true;
    loadSamples(userId).then((data) => {
      if (active) { setRows(data); setError(""); }
    }).catch((err) => {
      if (active) setError(err.message);
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [userId, attempt]);

  async function save(file, actual, code) {
    if (rows.some((r) => r.sample_code === code)) throw new Error("Kode sudah dipakai. Gunakan kode baru.");
    setBusy(true);
    try {
      const row = await evaluateOrange(file, actual, code);
      setRows((prev) => [row, ...prev.filter((r) => r.id !== row.id)]);
      setWrongOnly(false);
      return row;
    } finally {
      setBusy(false);
    }
  }

  async function remove(row) {
    if (!window.confirm(`Hapus sampel ${row.sample_code} dari pengujian? Hanya hapus data yang keliru dimasukkan.`)) return;
    setBusy(true);
    try {
      await removeSample(userId, row.id);
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      setFormKey((n) => n + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const stats = summarizeTests(rows);
  const filtered = wrongOnly ? rows.filter((r) => r.actual !== r.predicted) : rows;
  const accuracy = stats.accuracy == null ? "—" :
    stats.accuracy.toLocaleString("id-ID", { maximumFractionDigits: 2 }) + "%";
  return (
    <div className="ev-page">
      <div className="ev-head">
        <div>
          <span className="eyebrow">EVALUASI KLASIFIKASI</span>
          <h1>Pengujian Sistem</h1>
          <p>Bandingkan hasil YOLO dan analisis warna dengan kategori aktual.</p>
        </div>
        <div className="ev-actions">
          <button type="button" aria-label="Muat ulang sampel" title="Muat ulang sampel" disabled={busy}
            onClick={() => {setBusy(true); setAttempt((n) => n + 1);}}><RefreshCw size={17} /></button>
          <button type="button" disabled={!rows.length || busy || !!error} onClick={() => downloadTests(rows)}>
            <Download size={17}/>Unduh CSV
          </button>
        </div>
      </div>
      {error && <p role="alert" className="ev-warning">{error} Gunakan tombol muat ulang di atas.</p>}
      {busy && !rows.length && <p role="status">Memproses data pengujian…</p>}
      <section className="ev-stats" aria-label="Ringkasan pengujian">
        <div><span>Total sampel</span><strong>{rows.length}</strong><small>Jeruk diuji</small></div>
        <div><span>Benar</span><strong>{stats.correct}</strong><small>Sesuai kategori</small></div>
        <div><span>Salah</span><strong>{stats.failed}</strong><small>Termasuk gagal deteksi</small></div>
        <div><span>Akurasi</span><strong>{accuracy}</strong><small>Benar ÷ total sampel</small></div>
      </section>
      <section className="content-card ev-progress">
        <div><h3>Target sampel</h3><b>{stats.progress === goal ? "Target tercapai" : stats.progress + " / " + goal}</b></div>
        {classes.map((name, i) => (
          <div key={name}>
            <span>{name} <b>{stats.totals[i]} / {target}</b></span>
            <progress aria-label={name} max={target} value={Math.min(stats.totals[i], target)} />
          </div>
        ))}
      </section>
      <div className="ev-layout">
        <TestForm key={formKey} disabled={busy || !!error} onSaved={save} />
        <Matrix stats={stats} />
      </div>
      <section className="content-card ev-list">
        <div className="ev-head">
          <h3>Daftar sampel ({filtered.length})</h3>
          <label><input type="checkbox" checked={wrongOnly} onChange={(e) => setWrongOnly(e.target.checked)}/> Hanya yang salah</label>
        </div>
        {filtered.length ? (
          <div className="table-wrapper">
            <table className="data-table">
              <thead><tr>
                {["Kode","Aktual","Prediksi akhir","Hasil","Waktu (WIB)","Aksi"].map((h) => <th key={h}>{h}</th>)}
              </tr></thead>
              <tbody>{filtered.map((row) => (
                <tr key={row.id}>
                  <td>{row.sample_code}</td><td>{row.actual}</td><td>{row.predicted}</td>
                  <td>{row.actual === row.predicted ? <b className="ev-ok">Benar</b> : <b className="ev-bad">Salah</b>}</td>
                  <td>{dateFmt.format(new Date(row.created_at))}</td>
                  <td><button type="button" aria-label={"Hapus " + row.sample_code} disabled={busy || !!error}
                    onClick={() => remove(row)}><Trash2 size={16} /></button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p>{wrongOnly ? "Tidak ada hasil salah." : "Belum ada sampel. Pilih kategori aktual dan unggah foto pertama."}</p>}
      </section>
    </div>
  );
}
