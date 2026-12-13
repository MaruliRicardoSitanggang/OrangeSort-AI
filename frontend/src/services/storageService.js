
import { supabase } from "../lib/supabaseClient";

const BUCKET_NAME = "orange-images";

export async function downloadOrangeImage(imagePath) {
  if (!imagePath) {
    throw new Error("Lokasi gambar tidak tersedia.");
  }

  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .download(imagePath);

  if (error) {
    throw new Error(
      error.message || "Gagal mengambil gambar."
    );
  }

  return data;
}

export async function getOrangeImageUrl(imagePath) {
  if (!imagePath) {
    throw new Error("Lokasi gambar tidak tersedia.");
  }

  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .createSignedUrl(imagePath, 300);

  if (error) {
    throw new Error(
      error.message || "Gagal mendapatkan URL gambar."
    );
  }

  return data.signedUrl;
}
