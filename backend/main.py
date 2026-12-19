from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError
import asyncio
import hashlib
import re
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from ultralytics import YOLO
from PIL import Image, ImageOps, UnidentifiedImageError
from pathlib import Path
from threading import Lock, BoundedSemaphore
from collections import deque
from io import BytesIO
from dotenv import load_dotenv
from supabase import create_client
from uuid import uuid4
import logging
import numpy as np
import os
import time

# =====================================
# KONFIGURASI
# =====================================

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

MODEL_PATH = BASE_DIR / "models" / "best_v3.pt"

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_PUBLISHABLE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY")
SUPABASE_SECRET_KEY = os.getenv("SUPABASE_SECRET_KEY")
SUPABASE_BUCKET = os.getenv("SUPABASE_BUCKET", "orange-images")

MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_PIXELS = 20_000_000
MAX_REQUEST_SIZE = 11 * 1024 * 1024
UPLOAD_TIMEOUT = 30

# Pembatasan deteksi per pengguna (rolling window).
RATE_LIMIT = 10
RATE_WINDOW = 60

MODEL_CLASSES = ["Mentah", "Matang", "Busuk"]
CATEGORIES = ["Mentah", "Setengah Matang", "Matang", "Busuk"]

# Ambang awal dari penilaian visual. Pada rentang 35–38,5 derajat,
# jingga yang lebih pekat masih bisa masuk Matang. Saturasi PIL berskala 0–255.
HUE_MATANG = 35.0
HUE_MATANG_PEKAT = 38.5
SATURASI_PEKAT = 0.75 * 255
HUE_MENTAH = 60

# Ambang heuristik untuk meninjau prediksi Busuk saja. Gunakan persen seperti API.
BUSUK_CONF_KUAT_PCT = 90.0
MIN_PROPORSI_KULIT = 0.97
MAX_PROPORSI_GELAP = 0.01

if not all([
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY
]):
    raise RuntimeError("Konfigurasi Supabase belum lengkap")

if not MODEL_PATH.exists():
    raise RuntimeError("Model best_v3.pt tidak ditemukan")

# Client khusus akses database dan storage
supabase_admin = create_client(
    SUPABASE_URL,
    SUPABASE_SECRET_KEY
)

# =====================================
# MODEL YOLO
# =====================================

model = YOLO(str(MODEL_PATH))

if set(model.names.values()) != set(MODEL_CLASSES):
    raise RuntimeError("Kategori model tidak sesuai")

model_lock = Lock()

# =====================================
# ATURAN WARNA
# =====================================

def kulit_tampak_seragam(image, box):
    """Periksa area yang lebih luas dari potongan tengah untuk mencari bercak."""
    x1, y1, x2, y2 = box
    if min(x2 - x1, y2 - y1) < 32:
        return False

    # Elips dalam kotak YOLO membatasi pengaruh latar dan penggaris di sudut.
    # Resize langsung dari box agar tidak menyalin seluruh foto resolusi tinggi.
    ukuran = (min(320, round(x2 - x1)), min(320, round(y2 - y1)))
    buah = image.resize(ukuran, Image.Resampling.BOX, box=tuple(box))
    y, x = np.ogrid[:buah.height, :buah.width]
    area = (
        ((x + 0.5) / buah.width - 0.5) ** 2
        + ((y + 0.5) / buah.height - 0.5) ** 2 <= 0.44 ** 2
    )
    h, s, v = np.asarray(buah.convert("HSV"))[area].T
    h = h.astype(np.float32) * (360.0 / 255)
    terang = np.median(v)
    if terang < 100 or np.median(s) < 120:
        return False

    # Ukur kegelapan relatif terhadap kulit buah itu sendiri. Piksel gelap
    # dan pucat tetap masuk penyebut, sekalipun dikecualikan dari rata-rata Hue.
    gelap = v < 0.5 * terang
    kulit = (h >= 15) & (h <= 145) & (s >= 75) & ~gelap
    return gelap.mean() <= MAX_PROPORSI_GELAP and kulit.mean() >= MIN_PROPORSI_KULIT


def kategori_kematangan(hue, saturasi_valid):
    """Gunakan median saturasi kulit hanya di perbatasan jingga dan kuning."""
    if hue > HUE_MENTAH:
        return "Mentah"
    if hue < HUE_MATANG:
        return "Matang"
    if hue < HUE_MATANG_PEKAT and np.median(saturasi_valid) >= SATURASI_PEKAT:
        return "Matang"
    return "Setengah Matang"


def analisis_warna(image, box, prediksi, confidence_pct=None):
    """RGB rata-rata area tengah, Hue hanya untuk piksel berwarna yang cukup terang."""
    x1, y1, x2, y2 = box
    dx, dy = (x2 - x1) * 0.2, (y2 - y1) * 0.2
    kulit = image.crop((
        max(0, int(x1 + dx)), max(0, int(y1 + dy)),
        min(image.width, int(x2 - dx) + 1), min(image.height, int(y2 - dy) + 1)
    ))
    # Batasi penggunaan memori untuk foto beresolusi tinggi.
    kulit.thumbnail((640, 640), Image.Resampling.BOX)
    rgb = np.asarray(kulit).mean(axis=(0, 1))
    h, s, v = np.moveaxis(np.asarray(kulit.convert("HSV")), -1, 0)
    h = h.astype(np.float32) * (360.0 / 255)
    valid = (s > 60) & (v > 50) & (h < 180)
    hue = None
    kategori = prediksi
    if valid.mean() >= 0.2:
        hue = round(float(h[valid].mean()), 2)
        # Hue hanya menentukan kematangan. Pertahankan Busuk bila keyakinan
        # model tinggi atau foto tidak cukup mendukung koreksi.
        if prediksi != "Busuk" or (
            confidence_pct is not None
            and confidence_pct < BUSUK_CONF_KUAT_PCT
            and kulit_tampak_seragam(image, box)
        ):
            kategori = kategori_kematangan(hue, s[valid])

    return {
        "red": round(float(rgb[0])),
        "green": round(float(rgb[1])),
        "blue": round(float(rgb[2])),
        "hue": hue,
        "yolo_category": prediksi,
        "kategori": kategori,
    }


def skala_foto(referensi_cm, referensi_px, lebar_foto):
    """Referensi mendatar pada foto asli setelah orientasi EXIF dikoreksi."""
    if referensi_cm is None and referensi_px is None:
        return None
    if (referensi_cm is None or referensi_px is None
            or not 0 < referensi_cm <= 1000 or not 1 <= referensi_px <= lebar_foto):
        raise HTTPException(422, "Isi panjang referensi dalam cm dan lebar piksel pada foto asli.")
    return referensi_cm / referensi_px


def estimasi_ukuran(box, skala, lebar_foto):
    """Perkiraan lebar jeruk jika acuan dan buah berada pada bidang yang sama."""
    x1, _, x2, _ = box
    if skala is None or x1 <= 0 or x2 >= lebar_foto:
        return None, None
    diameter = round((x2 - x1) * skala, 2)
    if diameter <= 0:
        return None, None
    # Ambang sementara dalam cm. Verifikasi dengan pengukuran buah asli.
    ukuran = "Kecil" if diameter < 6 else "Sedang" if diameter <= 8 else "Besar"
    return diameter, ukuran


def analisis_jeruk(image, skala=None):
    with model_lock:
        result = model.predict(
            source=image, conf=0.5, imgsz=640, device="cpu", verbose=False
        )[0]

    detections = []
    if result.boxes is None:
        return detections
    for box in result.boxes:
        coords = box.xyxy[0].tolist()
        x1, y1, x2, y2 = coords
        if not (0 <= x1 < x2 <= image.width and 0 <= y1 < y2 <= image.height):
            continue
        prediksi = result.names[int(box.cls.item())]
        confidence_pct = round(float(box.conf.item()) * 100, 2)
        diameter, ukuran = estimasi_ukuran(coords, skala, image.width)
        detections.append({
            "id": str(uuid4()),
            **analisis_warna(image, coords, prediksi, confidence_pct),
            # Confidence milik yolo_category, bukan hasil aturan HSV.
            "confidence": confidence_pct,
            "diameter_cm": diameter,
            "ukuran": ukuran,
            "bounding_box": dict(zip(
                ("x1", "y1", "x2", "y2"),
                [round(v, 6) for v in box.xyxyn[0].tolist()]
            )),
        })
    return detections


# Satu proses deteksi aktif untuk setiap proses backend.
rate_lock = Lock()
request_history = {}
detect_slots = BoundedSemaphore(1)
upload_slots = BoundedSemaphore(2)

# Batasi seluruh body multipart sebelum FastAPI mem-parsing file.
class UploadLimitMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if (scope["type"] != "http" or scope["method"] != "POST"
                or scope["path"].rstrip("/") not in ("/detect", "/evaluate")):
            await self.app(scope, receive, send)
            return

        async def reject(status, detail):
            response = JSONResponse({"detail": detail}, status_code=status)
            await response(scope, receive, send)

        headers = dict(scope.get("headers", []))
        length = headers.get(b"content-length")
        if length is not None:
            try:
                size = int(length)
                if size < 0:
                    raise ValueError()
            except ValueError:
                await reject(400, "Content-Length tidak valid")
                return
            if size > MAX_REQUEST_SIZE:
                await reject(413, "Ukuran permintaan terlalu besar")
                return

        if not upload_slots.acquire(blocking=False):
            await reject(429, "Server sibuk. Coba lagi.")
            return

        try:
            body = bytearray()

            async def collect():
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return False
                    chunk = message.get("body", b"")
                    if len(body) + len(chunk) > MAX_REQUEST_SIZE:
                        raise HTTPException(413, "Ukuran permintaan terlalu besar")
                    body.extend(chunk)
                    if not message.get("more_body", False):
                        return True

            try:
                complete = await asyncio.wait_for(collect(), timeout=UPLOAD_TIMEOUT)
            except asyncio.TimeoutError:
                await reject(408, "Waktu upload habis")
                return
            except HTTPException as exc:
                await reject(exc.status_code, exc.detail)
                return

            if not complete:
                return

            delivered = False

            async def replay():
                nonlocal delivered
                if not delivered:
                    delivered = True
                    data = bytes(body)
                    body.clear()
                    return {"type": "http.request", "body": data, "more_body": False}
                return await receive()

            await self.app(scope, replay, send)
        finally:
            upload_slots.release()


# =====================================
# FASTAPI
# =====================================

app = FastAPI(
    title="OrangeSort AI API",
    description="API deteksi dan penyortiran buah jeruk",
    version="2.4.2"
)

app.add_middleware(UploadLimitMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"]
)

security = HTTPBearer(auto_error=False)

# =====================================
# VERIFIKASI PENGGUNA
# =====================================

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Silakan login terlebih dahulu",
            headers={"WWW-Authenticate": "Bearer"}
        )

    try:
        auth_client = create_client(
            SUPABASE_URL,
            SUPABASE_PUBLISHABLE_KEY
        )

        response = auth_client.auth.get_user(
            credentials.credentials
        )

    except Exception as exc:
        if getattr(exc, "status", None) in (400, 401, 403):
            raise HTTPException(
                status_code=401,
                detail="Sesi login tidak valid atau sudah berakhir"
            )

        raise HTTPException(
            status_code=503,
            detail="Verifikasi pengguna sedang tidak tersedia"
        )

    if not response or not response.user:
        raise HTTPException(
            status_code=401,
            detail="Pengguna tidak ditemukan"
        )

    return str(response.user.id)

# =====================================
# PEMBATASAN PERMINTAAN DETEKSI
# =====================================

def limit_detection(user_id: str = Depends(get_current_user)):
    with rate_lock:
        now = time.monotonic()

        # Hapus catatan permintaan yang sudah melewati batas waktu.
        for uid in list(request_history):
            history = request_history[uid]

            while history and now - history[0] >= RATE_WINDOW:
                history.popleft()

            if not history:
                del request_history[uid]

        history = request_history.get(user_id)

        if history is not None and len(history) >= RATE_LIMIT:
            retry_after = max(1, int(RATE_WINDOW - (now - history[0])) + 1)
            raise HTTPException(
                status_code=429,
                detail="Terlalu banyak deteksi. Silakan coba lagi nanti.",
                headers={"Retry-After": str(retry_after)}
            )

        # Tolak permintaan jika server masih memproses deteksi lain.
        if not detect_slots.acquire(blocking=False):
            raise HTTPException(
                status_code=429,
                detail="Server sedang memproses deteksi lain. Coba lagi.",
                headers={"Retry-After": "2"}
            )

        try:
            request_history.setdefault(user_id, deque()).append(now)
        except BaseException:
            detect_slots.release()
            raise

    try:
        yield user_id
    finally:
        # Slot selalu dikembalikan, termasuk jika proses deteksi gagal.
        detect_slots.release()

# =====================================
# ENDPOINT UTAMA
# =====================================

@app.get("/")
def home():
    return {
        "message": "OrangeSort AI Backend",
        "status": "running",
        "model": "YOLOv8n V3"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": True,
        "version": app.version,
        "device": "cpu",
        "categories": CATEGORIES,
        "storage_bucket": SUPABASE_BUCKET
    }


@app.get("/auth/me")
def auth_me(user_id: str = Depends(get_current_user)):
    return {
        "authenticated": True,
        "user_id": user_id
    }

# =====================================
# ENDPOINT DETEKSI
# =====================================

def baca_foto(file):
    contents = file.file.read(MAX_FILE_SIZE + 1)

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="File gambar kosong"
        )

    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Ukuran gambar maksimal 10 MB"
        )

    # Validasi gambar
    try:
        with Image.open(BytesIO(contents)) as original:

            formats = {
                "JPEG": ("jpg", "image/jpeg"),
                "PNG": ("png", "image/png"),
                "WEBP": ("webp", "image/webp")
            }

            if original.format not in formats:
                raise HTTPException(
                    status_code=415,
                    detail="Gunakan gambar JPG, PNG atau WEBP"
                )

            extension, content_type = formats[original.format]

            if original.width * original.height > MAX_PIXELS:
                raise HTTPException(
                    status_code=413,
                    detail="Resolusi gambar terlalu besar"
                )

            image = ImageOps.exif_transpose(
                original
            ).convert("RGB")

    except (
        UnidentifiedImageError,
        OSError,
        ValueError,
        Image.DecompressionBombError
    ):
        raise HTTPException(
            status_code=400,
            detail="File gambar tidak valid"
        )

    return contents, image, extension, content_type


def prediksi_foto(image, skala=None):
    try:
        return analisis_jeruk(image, skala)
    except Exception:
        logging.exception("Inferensi model gagal")
        raise HTTPException(status_code=500, detail="Proses deteksi gagal")


@app.post("/evaluate")
def evaluate(
    file: UploadFile = File(...),
    actual: str = Form(...),
    sample_code: str = Form(...),
    user_id: str = Depends(limit_detection)
):
    """Satu jeruk per foto. Hasil uji tidak menambah riwayat deteksi harian."""
    code = sample_code.strip().upper()
    if not re.fullmatch(r"[A-Z0-9][A-Z0-9_-]{0,23}", code):
        raise HTTPException(422, "Kode sampel tidak valid.")
    if actual not in ("Mentah", "Setengah Matang", "Matang"):
        raise HTTPException(422, "Pilih satu dari tiga kategori aktual.")

    contents, image, _, _ = baca_foto(file)
    results = prediksi_foto(image)
    # Label aktual tidak memengaruhi prediksi. Tanpa satu kotak yang unik
    # tidak ada prediksi yang bisa dipasangkan dengan buah yang diuji.
    if len(results) == 1:
        item = results[0]
        predicted = item["kategori"]
    else:
        item = {}
        predicted = "Deteksi ganda" if results else "Tidak terdeteksi"

    row = {
        "user_id": user_id,
        "sample_code": code,
        "photo_hash": hashlib.sha256(contents).hexdigest(),
        "actual": actual,
        "predicted": predicted,
        **{key: item.get(key) for key in
           ("yolo_category", "confidence", "red", "green", "blue", "hue")},
    }
    try:
        response = supabase_admin.table("orange_evaluations").insert(row).execute()
        saved = response.data[0]
    except Exception as exc:
        err_code = str(getattr(exc, "code", ""))
        if err_code == "23505":
            raise HTTPException(409, "Kode sampel atau file foto ini sudah pernah diuji. Periksa daftar sampel.")
        if err_code in ("42P01", "PGRST205", "PGRST204"):
            raise HTTPException(503, "Periksa pemasangan pengujian.sql di Supabase.")
        logging.error("Simpan pengujian gagal (%s)", type(exc).__name__)
        raise HTTPException(502, "Belum bisa memastikan penyimpanan. Muat ulang daftar sebelum mencoba lagi.")
    return {k: v for k, v in saved.items() if k not in ("user_id", "photo_hash")}


@app.post("/detect")
def detect(
    file: UploadFile = File(...),
    referensi_cm: float | None = Form(None, description="Panjang acuan dalam cm pada bidang jeruk"),
    referensi_px: float | None = Form(None, description="Lebar acuan dalam piksel pada foto asli"),
    user_id: str = Depends(limit_detection)
):
    start_time = time.perf_counter()

    contents, image, extension, content_type = baca_foto(file)
    skala = skala_foto(referensi_cm, referensi_px, image.width)
    detections = prediksi_foto(image, skala)

    counts = dict.fromkeys(CATEGORIES, 0)
    for item in detections:
        counts[item["kategori"]] += 1

    batch_id = str(uuid4())
    image_path = None

    # Simpan hanya jika jeruk terdeteksi
    if detections:

        image_path = f"{user_id}/{batch_id}.{extension}"

        # Upload satu foto ke Supabase Storage
        try:
            supabase_admin.storage.from_(
                SUPABASE_BUCKET
            ).upload(
                path=image_path,
                file=contents,
                file_options={
                    "content-type": content_type,
                    "upsert": "false"
                }
            )

        except Exception as exc:
            logging.error(
                "Upload storage gagal: %s",
                type(exc).__name__
            )

            raise HTTPException(
                status_code=502,
                detail="Gagal menyimpan foto ke Supabase"
            )

        # Siapkan satu record untuk setiap jeruk
        records = [
            {**d, "user_id": user_id, "batch_id": batch_id, "image_path": image_path}
            for d in detections
        ]

        # Simpan riwayat ke database
        try:
            supabase_admin.table(
                "detections"
            ).insert(records).execute()

        except Exception as exc:
            logging.error(
                "Insert database gagal. Batch: %s, error: %s",
                batch_id,
                type(exc).__name__
            )

            # Hapus foto hanya jika database secara eksplisit menolak transaksi.
            # Jika timeout/koneksi putus, status commit tidak pasti: jangan
            # hapus foto yang mungkin sudah dirujuk oleh record yang tersimpan.
            code = str(getattr(exc, "code", ""))
            definite_rejection = isinstance(exc, APIError) and (
                code.startswith(("22", "23")) or code in {"42501", "PGRST204", "PGRST205"}
            )
            if definite_rejection:
                try:
                    supabase_admin.storage.from_(SUPABASE_BUCKET).remove([image_path])
                except Exception as cleanup_exc:
                    logging.warning("Cleanup storage gagal. Batch: %s, error: %s",
                                    batch_id, type(cleanup_exc).__name__)
            else:
                logging.warning("Status insert tidak pasti; periksa batch %s sebelum cleanup",
                                batch_id)

            raise HTTPException(
                status_code=502,
                detail="Gagal menyimpan riwayat deteksi"
            )

    processing_time = round(
        (time.perf_counter() - start_time) * 1000,
        2
    )

    return {
        "success": True,
        "saved": bool(detections),
        "message": (
            "Deteksi berhasil dan tersimpan"
            if detections
            else "Tidak ada jeruk terdeteksi"
        ),
        "batch_id": batch_id if detections else None,
        "total_jeruk": len(detections),
        "counts": counts,
        "detections": detections,
        "image_path": image_path,
        "image_width": image.width,
        "image_height": image.height,
        "processing_time_ms": processing_time
    }


if __name__ == "__main__":
    # Mode uji lokal memakai model asli tanpa memanggil Storage atau menyimpan riwayat.
    import argparse
    import json

    parser = argparse.ArgumentParser(description="Uji satu foto tanpa menyimpan ke Supabase.")
    parser.add_argument("--uji", type=Path, required=True, help="Lokasi foto jeruk")
    parser.add_argument("--referensi-cm", type=float)
    parser.add_argument("--referensi-px", type=float)
    args = parser.parse_args()
    if not args.uji.is_file():
        parser.error("Foto tidak ditemukan. Periksa lokasi dan ekstensi file.")
    try:
        with Image.open(args.uji) as foto:
            if foto.width * foto.height > MAX_PIXELS:
                parser.error("Resolusi foto melebihi 20 megapiksel.")
            gambar = ImageOps.exif_transpose(foto).convert("RGB")
        skala = skala_foto(args.referensi_cm, args.referensi_px, gambar.width)
    except HTTPException as exc:
        parser.error(exc.detail)
    except (OSError, ValueError, Image.DecompressionBombError):
        parser.error("Foto tidak dapat dibaca.")
    hasil = analisis_jeruk(gambar, skala)
    print(json.dumps({"total_jeruk": len(hasil), "detections": hasil}, indent=2))

