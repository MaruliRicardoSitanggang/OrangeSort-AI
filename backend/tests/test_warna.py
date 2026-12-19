"""Jalankan dari akar proyek dengan python -m unittest discover -s backend/tests."""
from importlib.util import module_from_spec, spec_from_file_location
import os
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image, ImageDraw


def muat_backend():
    spec = spec_from_file_location("backend_uji", Path(__file__).parents[1] / "main.py")
    backend = module_from_spec(spec)
    with (
        patch.dict(os.environ, SUPABASE_URL="http://localhost",
                   SUPABASE_SECRET_KEY="test", SUPABASE_PUBLISHABLE_KEY="test"),
        patch("supabase.create_client"),
        patch("ultralytics.YOLO") as model,
    ):
        model.return_value.names = {0: "Mentah", 1: "Matang", 2: "Busuk"}
        spec.loader.exec_module(backend)
    return backend


class UjiWarna(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.backend = muat_backend()

    def prediksi(self, foto, conf=65.0, label="Busuk"):
        return self.backend.analisis_warna(foto, (0, 0, *foto.size), label, conf)

    def test_batas_hue_dan_saturasi(self):
        for hue, saturasi, kategori in [
            (34.99, 100, "Matang"),
            (35.00, 191, "Setengah Matang"),
            (35.00, 192, "Matang"),
            (38.49, 255, "Matang"),
            (38.50, 255, "Setengah Matang"),
            (39.24, 166, "Setengah Matang"),
            (52.22, 142, "Setengah Matang"),
            (60.00, 255, "Setengah Matang"),
            (60.01, 255, "Mentah"),
        ]:
            with self.subTest(hue=hue, saturasi=saturasi):
                self.assertEqual(
                    self.backend.kategori_kematangan(hue, np.array([saturasi])),
                    kategori,
                )

    def test_hue_sama_saturasi_berbeda(self):
        # Kedua warna menghasilkan Hue 35,29° di Pillow.
        pucat = Image.new("RGB", (100, 100), (200, 147, 70))
        pekat = Image.new("RGB", (100, 100), (250, 156, 12))
        a = self.prediksi(pucat, 95, "Matang")
        b = self.prediksi(pekat, 95, "Matang")
        self.assertEqual(a["hue"], b["hue"])
        self.assertEqual(a["kategori"], "Setengah Matang")
        self.assertEqual(b["kategori"], "Matang")
        self.assertEqual(self.prediksi(pucat, 95)["kategori"], "Busuk")
        self.assertEqual(self.prediksi(pucat, 65)["kategori"], "Setengah Matang")

    def test_piksel_abu_abu_tidak_mengencerkan_saturasi_kulit(self):
        foto = Image.new("RGB", (100, 100), (250, 156, 12))
        ImageDraw.Draw(foto).rectangle((0, 0, 55, 99), fill="gray")
        self.assertEqual(self.prediksi(foto, 95, "Mentah")["kategori"], "Matang")

    def test_koreksi_mengikuti_hue_dan_menjaga_prediksi_asli(self):
        for warna, kategori in [("orange", "Matang"), ("yellow", "Setengah Matang"),
                                ("lime", "Mentah")]:
            with self.subTest(warna=warna):
                foto = Image.new("RGB", (100, 100), warna)
                hasil = self.prediksi(foto)
                self.assertEqual(hasil["kategori"], kategori)
                self.assertEqual(hasil["yolo_category"], "Busuk")
                self.assertEqual(self.prediksi(foto, 99, "Mentah")["kategori"], kategori)

    def test_tetap_busuk_jika_bukti_tidak_cukup(self):
        for warna, sisi, conf in [("orange", 100, 90), ("orange", 100, None),
                                  ("orange", 24, 65), ("black", 100, 65),
                                  ("gray", 100, 65), ((80, 48, 15), 100, 65)]:
            with self.subTest(warna=warna, sisi=sisi, conf=conf):
                foto = Image.new("RGB", (sisi, sisi), warna)
                self.assertEqual(self.prediksi(foto, conf)["kategori"], "Busuk")

    def test_bercak_terlihat_meski_tidak_masuk_rata_rata_hue(self):
        for warna, kotak in [("black", (40, 40, 60, 60)), ("gray", (40, 40, 60, 60)),
                             ("black", (8, 40, 18, 60))]:
            with self.subTest(warna=warna, kotak=kotak):
                foto = Image.new("RGB", (100, 100), "orange")
                ImageDraw.Draw(foto).rectangle(kotak, fill=warna)
                hasil = self.prediksi(foto)
                self.assertLess(hasil["hue"], 40)
                self.assertEqual(hasil["kategori"], "Busuk")

    def test_sudut_kotak_dan_titik_kecil_tidak_mengubah_kategori(self):
        foto = Image.new("RGB", (100, 100), "orange")
        draw = ImageDraw.Draw(foto)
        draw.rectangle((0, 0, 19, 19), fill="black")
        draw.rectangle((40, 40, 42, 42), fill="black")
        self.assertEqual(self.prediksi(foto)["kategori"], "Matang")

    def test_confidence_per_kotak_dalam_persen(self):
        def box(x, conf):
            coords = np.array([[x, 0, x + 100, 100]])
            return SimpleNamespace(cls=np.array([2]), conf=np.array([conf], dtype=np.float32),
                                   xyxy=coords, xyxyn=coords / [200, 100, 200, 100])

        model = self.backend.model
        model.predict.return_value = [SimpleNamespace(
            boxes=[box(0, 0.6244), box(100, 0.90)], names=model.names)]
        hasil = self.backend.analisis_jeruk(Image.new("RGB", (200, 100), "orange"), 0.07)
        self.assertEqual([h["confidence"] for h in hasil], [62.44, 90.0])
        self.assertEqual([h["yolo_category"] for h in hasil], ["Busuk", "Busuk"])
        self.assertEqual([h["kategori"] for h in hasil], ["Matang", "Busuk"])
