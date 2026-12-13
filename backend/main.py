from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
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

# Pembatasan deteksi per pengguna (rolling window).
RATE_LIMIT = 10
RATE_WINDOW = 60

CATEGORIES = ["Mentah", "Matang", "Busuk"]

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

if set(model.names.values()) != set(CATEGORIES):
    raise RuntimeError("Kategori model tidak sesuai")

model_lock = Lock()

# Satu proses deteksi aktif untuk setiap proses backend.
rate_lock = Lock()
request_history = {}
detect_slots = BoundedSemaphore(1)

# =====================================
# FASTAPI
# =====================================

app = FastAPI(
    title="OrangeSort AI API",
    description="API deteksi dan penyortiran buah jeruk",
    version="2.1.0"
)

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

@app.post("/detect")
def detect(
    file: UploadFile = File(...),
    user_id: str = Depends(limit_detection)
):
    start_time = time.perf_counter()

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

    # Jalankan model YOLO
    try:
        with model_lock:
            result = model.predict(
                source=image,
                conf=0.5,
                imgsz=640,
                device="cpu",
                verbose=False
            )[0]

    except Exception:
        logging.exception("Inferensi model gagal")

        raise HTTPException(
            status_code=500,
            detail="Proses deteksi gagal"
        )

    detections = []

    counts = {
        "Mentah": 0,
        "Matang": 0,
        "Busuk": 0
    }

    batch_id = str(uuid4())

    # Ambil hasil deteksi
    if result.boxes is not None:
        for box in result.boxes:
            class_id = int(box.cls.item())
            category = result.names[class_id]

            confidence = round(
                float(box.conf.item()) * 100, 2
            )

            x1, y1, x2, y2 = box.xyxyn[0].tolist()

            counts[category] += 1

            detections.append({
                "id": str(uuid4()),
                "kategori": category,
                "confidence": confidence,
                "bounding_box": {
                    "x1": round(x1, 6),
                    "y1": round(y1, 6),
                    "x2": round(x2, 6),
                    "y2": round(y2, 6)
                }
            })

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
        records = []

        for detection in detections:
            records.append({
                "id": detection["id"],
                "user_id": user_id,
                "batch_id": batch_id,
                "kategori": detection["kategori"],
                "confidence": detection["confidence"],
                "image_path": image_path,
                "bounding_box": detection["bounding_box"]
            })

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
