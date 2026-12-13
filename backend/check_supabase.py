from pathlib import Path
from dotenv import load_dotenv
from supabase import create_client
import os

load_dotenv(Path(__file__).resolve().parent / ".env")

url = os.getenv("SUPABASE_URL")
key = os.getenv("SUPABASE_SECRET_KEY")
bucket = os.getenv("SUPABASE_BUCKET")

if not url or not key or not bucket:
    raise RuntimeError("Konfigurasi .env belum lengkap")

supabase = create_client(url, key)

print("=== PENGUJIAN SUPABASE ===")

supabase.table("detections").select("id").limit(1).execute()

print("[OK] Database terhubung")
print("[OK] Tabel detections tersedia")

supabase.storage.get_bucket(bucket)

print("[OK] Storage terhubung")
print("[OK] Bucket orange-images tersedia")

print("Integrasi Supabase berhasil!")