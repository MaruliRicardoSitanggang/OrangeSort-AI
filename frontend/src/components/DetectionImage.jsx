
import { useState, useEffect } from "react";

import {
  ImageOff,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import {
  downloadOrangeImage,
} from "../services/storageService";

export default function DetectionImage({ imagePath }) {
  const [image, setImage] = useState(null);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!imagePath) return;

    let cancelled = false;
    let objectUrl = "";

    async function loadImage() {
      try {
        const blob = await downloadOrangeImage(
          imagePath
        );

        if (cancelled) return;

        objectUrl = URL.createObjectURL(blob);

        setImage({
          path: imagePath,
          retry,
          url: objectUrl,
        });
      } catch (err) {
        if (!cancelled) {
          setError({
            path: imagePath,
            retry,
            message:
              err.message ||
              "Gagal memuat foto.",
          });
        }
      }
    }

    loadImage();

    return () => {
      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [imagePath, retry]);

  const currentImage =
    image?.path === imagePath &&
    image?.retry === retry
      ? image.url
      : "";

  const currentError =
    error?.path === imagePath &&
    error?.retry === retry
      ? error.message
      : "";

  if (!imagePath) {
    return (
      <div className="storage-empty">
        <ImageOff size={42} />
        <h4>Foto Tidak Tersedia</h4>

        <p>
          Tidak ada foto pada hasil deteksi ini.
        </p>
      </div>
    );
  }

  if (currentError) {
    return (
      <div className="storage-empty">
        <ImageOff size={42} />

        <h4>Gagal Memuat Foto</h4>

        <p>{currentError}</p>

        <button
          className="export-button"
          onClick={() =>
            setRetry((previous) => previous + 1)
          }
        >
          <RefreshCw size={16} />
          Coba Lagi
        </button>
      </div>
    );
  }

  if (!currentImage) {
    return (
      <div className="storage-empty">
        <LoaderCircle
          size={34}
          className="auth-spinner"
        />

        <p>Memuat foto dari penyimpanan...</p>
      </div>
    );
  }

  return (
    <div className="storage-image-container">
      <img
        src={currentImage}
        alt="Foto hasil deteksi buah jeruk"
        className="storage-image"
      />
    </div>
  );
}
