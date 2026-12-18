
import { supabase } from "../lib/supabaseClient";

export function getJakartaDate(value) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));

  const get = (type) =>
    parts.find((part) => part.type === type).value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function formatDetection(item) {
  return {
    id: item.id,
    kategori: item.kategori,
    confidence: Number(item.confidence),
    red: item.red ?? null,
    green: item.green ?? null,
    blue: item.blue ?? null,
    hue: item.hue ?? null,
    diameter_cm: item.diameter_cm ?? null,
    ukuran: item.ukuran ?? null,
    yolo_category: item.yolo_category ?? null,
    imagePath: item.image_path,
    boundingBox: item.bounding_box,
    batchId: item.batch_id,
    date: getJakartaDate(item.created_at),

    waktu: new Date(item.created_at).toLocaleString(
      "id-ID",
      {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      }
    ) + " WIB",
  };
}

export async function getDetections(userId) {
  const records = [];
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("detections")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    records.push(...data);

    if (data.length < pageSize) break;

    offset += pageSize;
  }

  return records.map(formatDetection);
}

export async function deleteDetection(id, userId) {
  const { data, error } = await supabase
    .from("detections")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) throw error;

  if (!data?.length) {
    throw new Error(
      "Data tidak ditemukan atau tidak dapat dihapus."
    );
  }
}
