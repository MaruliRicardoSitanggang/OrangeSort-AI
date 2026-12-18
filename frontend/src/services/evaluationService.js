import { supabase } from "../lib/supabaseClient";

const table = "orange_evaluations";
const columns = "id,created_at,sample_code,actual,predicted,yolo_category,confidence,red,green,blue,hue";

export async function loadSamples(userId) {
  const rows = [];
  const limit = 100;
  while (true) {
    const { data, error } = await supabase.from(table)
      .select(columns).eq("user_id", userId)
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(rows.length, rows.length + limit - 1);
    if (error) throw new Error("Daftar sampel belum dapat dibaca. Periksa koneksi dan pemasangan pengujian.sql di Supabase.");
    rows.push(...data);
    if (data.length < limit) return rows;
  }
}

export async function removeSample(userId, id) {
  const { data, error } = await supabase.from(table)
    .delete().eq("user_id", userId).eq("id", id).select("id");
  if (error || !data?.length) throw new Error("Penghapusan belum terkonfirmasi. Muat ulang daftar.");
}
