import { useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Ruler, X } from "lucide-react";
import { photoPoint, reference } from "../utils/calibration";
import "../styles/calibration.css";

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const fmt = (value) => number.format(value);

export default function Calibration({ preview, value, onChange, locked, readOnly }) {
  const [editing, setEditing] = useState(false);
  if (readOnly && !value) return null;

  return (
    <div className="cal">
      <div className="cal-bar">
        <Ruler size={21} aria-hidden="true" />
        <div>
          <strong>{value ? "Skala foto" : "Kalibrasi diameter"}</strong>
          <p>{value
            ? `${fmt(value.cm)} cm = ${fmt(value.px)} px · ${fmt(value.px / value.cm)} px/cm`
            : "Opsional untuk foto dengan penggaris."}</p>
        </div>
        {!readOnly && (
          <div className="cal-tools">
            <button disabled={locked} type="button" onClick={() => setEditing(true)}>
              {value ? "Ubah" : "Atur kalibrasi"}
            </button>
            {value && (
              <button disabled={locked} type="button" aria-label="Hapus kalibrasi"
                onClick={() => onChange(null)}><X size={17} /></button>
            )}
          </div>
        )}
      </div>
      {editing && (
        <Editor preview={preview} value={value} onClose={() => setEditing(false)}
          onApply={(next) => { onChange(next); setEditing(false); }} />
      )}
    </div>
  );
}

function Editor({ preview, value, onClose, onApply }) {
  const dialog = useRef(null);
  const drag = useRef(null);
  const [points, setPoints] = useState(value?.points ?? []);
  const [length, setLength] = useState(String(value?.cm ?? 10).replace(".", ","));
  const [size, setSize] = useState(null);
  const [failed, setFailed] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [active, setActive] = useState(0);
  const { cm, px, error, ready } = reference(points, length, size?.width);

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  // Batasi perbesaran agar tanda di sekitar titik tetap terlihat pada foto besar.
  const zoom = size ? Math.min(2, 2400 / Math.max(size.width, size.height)) : 1;
  const position = (p) => ({
    left: `${100 * p.x / size.width}%`,
    top: `${100 * p.y / size.height}%`,
  });

  function place(index, point) {
    setPoints((old) => {
      const next = old.slice();
      next[index] = point;
      return next;
    });
    setActive(index);
  }

  function pointer(event) {
    if (!size || !event.isPrimary) return;
    const area = event.currentTarget;
    const rect = area.getBoundingClientRect();
    const p = photoPoint(event.clientX, event.clientY, rect, size);
    if (event.type === "pointerdown") {
      if (event.button !== 0) return;
      area.setPointerCapture(event.pointerId);
      const distance = (q) => Math.hypot(
        (p.x - q.x) * rect.width / size.width,
        (p.y - q.y) * rect.height / size.height
      );
      let index = points.length;
      if (index === 2) index = distance(points[0]) < distance(points[1]) ? 0 : 1;
      else if (index === 1 && distance(points[0]) < 8) index = 0;
      drag.current = index;
    }
    if (drag.current !== null) place(drag.current, p);
    if (event.type === "pointerup") drag.current = null;
    setCursor(event.type === "pointerup" ? null : p);
  }

  function handleKey(event) {
    const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!size || (!Object.hasOwn(steps, event.key) && event.key !== "Enter")) return;
    event.preventDefault();
    const p = cursor ?? points[active] ?? { x: size.width / 2, y: size.height / 2 };
    if (event.key === "Enter") {
      place(points.length < 2 ? points.length : active, p);
      if (points.length === 2) setActive(1 - active);
      setCursor(null);
      return;
    }
    const [dx, dy] = steps[event.key];
    const step = event.shiftKey ? 10 : 1;
    const next = photoPoint(p.x + dx * step, p.y + dy * step, { ...size, left: 0, top: 0 }, size);
    setCursor(next);
    if (points.length === 2) place(active, next);
  }

  return (
    <dialog className="cal-dialog" ref={dialog} aria-labelledby="cal-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header>
        <Ruler size={22} aria-hidden="true" />
        <h2 id="cal-title">Kalibrasi diameter</h2>
        <button type="button" aria-label="Tutup kalibrasi" onClick={onClose}><X size={20} /></button>
      </header>
      <div className="cal-layout">
        <div className="cal-stage">
          {failed ? <p role="alert">Foto tidak dapat dibuka. Pilih foto lain.</p> : (
            <div className="cal-photo" role="application" tabIndex={0}
              aria-label="Penggaris pada foto. Gunakan panah untuk bergerak, Shift untuk 10 piksel, Enter untuk menandai atau berganti titik."
              onKeyDown={handleKey} onBlur={() => setCursor(null)}
              onPointerDown={pointer} onPointerMove={pointer} onPointerUp={pointer}
              onPointerLeave={() => setCursor(null)}
              onLostPointerCapture={() => { drag.current = null; setCursor(null); }}>
              <img src={preview} alt="Jeruk dan penggaris" draggable={false}
                onLoad={({ currentTarget: img }) => setSize({ width: img.naturalWidth, height: img.naturalHeight })}
                onError={() => setFailed(true)} />
              {size && points.length === 2 && (
                <svg aria-hidden="true" viewBox={`0 0 ${size.width} ${size.height}`} preserveAspectRatio="none">
                  <line x1={points[0].x} y1={points[0].y} x2={points[1].x} y2={points[1].y}
                    stroke="#ffbc37" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                </svg>
              )}
              {size && points.map((p, i) => (
                <span key={i} className="cal-point" style={position(p)}>
                  <b style={p.x > size.width * 0.7 ? { right: 18 } : { left: 18 }}>{i ? "B" : "A"}</b>
                </span>
              ))}
              {cursor && (
                <>
                  <span className="cal-aim" style={position(cursor)} />
                  <span className="cal-lens" aria-hidden="true"
                    style={{ [cursor.y < size.height / 2 ? "bottom" : "top"]: 12,
                      backgroundImage: `url("${preview}")`,
                      backgroundSize: `${size.width * zoom}px ${size.height * zoom}px`,
                      backgroundPosition: `calc(50% + ${(size.width / 2 - cursor.x) * zoom}px) calc(50% + ${(size.height / 2 - cursor.y) * zoom}px)` }} />
                </>
              )}
            </div>
          )}
        </div>
        <div className="cal-panel">
          <strong aria-live="polite">{["Tandai titik A", "Tandai titik B", "Periksa jarak A–B"][points.length]}</strong>
          <p>Ketuk dua garis pada penggaris, misalnya 0 dan 10 cm. Geser titik untuk memperbaiki posisi.</p>
          <label htmlFor="cal-cm">Panjang nyata A–B (cm)</label>
          <input id="cal-cm" inputMode="decimal" value={length} maxLength={10}
            onChange={(event) => setLength(event.target.value)} />
          <dl>
            <div><dt>Jarak pada foto</dt><dd>{px == null ? "—" : `${fmt(px)} px`}</dd></div>
            <div><dt>Skala</dt><dd>{ready ? `${fmt(px / cm)} px/cm` : "—"}</dd></div>
          </dl>
          {error && <p className="cal-error" role="alert">{error}</p>}
          <p>Foto dari atas. Posisikan penggaris setinggi bagian terlebar jeruk agar estimasi lebih akurat.</p>
          <div className="cal-tools">
            <button type="button" disabled={!points.length} onClick={() => { setPoints([]); setCursor(null); }}>
              <RotateCcw size={15} /> Ulangi
            </button>
            <button type="button" className="cal-apply" disabled={!size || !ready || failed}
              onClick={() => onApply({ cm, px, points })}><Check size={17} /> Terapkan</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
