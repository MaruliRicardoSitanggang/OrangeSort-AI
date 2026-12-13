
import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

export default function CameraCapture({
  onCapture,
  onClose,
}) {
  const videoRef = useRef(null);

  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stream = null;
    let cancelled = false;

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "Kamera membutuhkan localhost atau HTTPS."
          );
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        videoRef.current.srcObject = stream;

        await videoRef.current.play();

        if (!cancelled) setReady(true);

      } catch (err) {
        stream?.getTracks().forEach((track) => track.stop());

        if (cancelled) return;

        if (err.name === "NotAllowedError") {
          setError("Izin kamera ditolak. Izinkan akses kamera.");
        } else if (err.name === "NotFoundError") {
          setError("Kamera tidak ditemukan pada perangkat.");
        } else if (err.name === "NotReadableError") {
          setError("Kamera sedang digunakan aplikasi lain atau tidak dapat diakses.");
        } else {
          setError(err.message || "Gagal membuka kamera.");
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;

      stream?.getTracks().forEach((track) => {
        track.stop();
      });
    };
  }, []);

  function takePhoto() {
    const video = videoRef.current;

    if (!ready || !video?.videoWidth || capturing) return;

    setCapturing(true);

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      setError("Gagal mengambil gambar.");
      setCapturing(false);
      return;
    }

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    canvas.toBlob(
      (blob) => {
        if (videoRef.current !== video) return;

        setCapturing(false);

        if (!blob) {
          setError("Gagal membuat foto.");
          return;
        }

        const file = new File(
          [blob],
          `jeruk_${Date.now()}.jpg`,
          { type: "image/jpeg" }
        );

        onCapture(file);
      },
      "image/jpeg",
      0.92
    );
  }

  return (
    <div className="camera-panel">
      <div className="camera-header">
        <h3>Kamera Langsung</h3>

        <button
          type="button"
          className="delete-button"
          onClick={onClose}
          aria-label="Tutup kamera"
        >
          <X size={22} />
        </button>
      </div>

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="camera-video"
      />

      {!ready && !error && (
        <p>Mengaktifkan kamera...</p>
      )}

      {error && (
        <div className="info-message ai-error">
          {error}
        </div>
      )}

      <button
        type="button"
        className="detect-button"
        disabled={!ready || capturing}
        onClick={takePhoto}
      >
        <Camera size={21} />
        {capturing ? "Memproses..." : "Ambil Gambar"}
      </button>
    </div>
  );
}
