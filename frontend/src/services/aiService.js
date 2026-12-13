
import { supabase } from "../lib/supabaseClient";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

async function getAccessToken() {
  const { data, error } =
    await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    throw new Error("Silakan login terlebih dahulu.");
  }

  return data.session.access_token;
}

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : `Permintaan gagal (${response.status})`
    );
  }

  return data;
}

// Memeriksa koneksi dan autentikasi backend
export async function checkBackendAuth() {
  const token = await getAccessToken();

  const response = await fetch(
    `${API_BASE_URL}/auth/me`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return parseResponse(response);
}

// Mengirim gambar ke FastAPI
export async function detectOrange(file) {
  if (!file) {
    throw new Error("Silakan pilih gambar.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Ukuran gambar maksimal 10 MB.");
  }

  const token = await getAccessToken();

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${API_BASE_URL}/detect`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    }
  );

  return parseResponse(response);
}
