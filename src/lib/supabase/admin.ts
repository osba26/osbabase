import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Admin client (service role) — HANYA untuk dipakai di server.
 *
 * Key ini menembus Row Level Security, jadi:
 *   - JANGAN pernah dipakai di komponen client / browser.
 *   - Impor "server-only" di atas akan membuat build GAGAL jika file ini
 *     tidak sengaja terimpor ke bundle client — ini pengaman.
 *   - Kontrol akses (siapa boleh baca/tulis) tetap ditegakkan di lapisan
 *     aplikasi lewat requireUser / requireRole sebelum memanggil query.
 *
 * Nilai key diambil dari env SUPABASE_SERVICE_ROLE_KEY (tanpa prefix
 * NEXT_PUBLIC_ agar tidak ikut terekspos ke browser).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY atau NEXT_PUBLIC_SUPABASE_URL belum diset di .env.local"
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
