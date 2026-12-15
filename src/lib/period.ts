import { cookies } from "next/headers";
import { resolvePeriod } from "@/lib/utils";

/** Nama cookie periode terpilih; ditulis oleh <MonthPicker> di browser. */
export const PERIOD_COOKIE = "osba_periode";

/**
 * Periode halaman: `?bulan=&tahun=` di URL bila ada, lalu periode terakhir
 * yang dipilih pengguna (cookie), terakhir bulan berjalan.
 *
 * Dulu hanya URL → bulan berjalan. Memilih Agustus di Statistik lalu membuka
 * Pelanggaran lewat sidebar (tautan tanpa query) membuat periode kembali ke
 * bulan ini, sehingga pengguna harus memilih ulang di setiap halaman.
 */
export function getPeriod(searchParams: { bulan?: string; tahun?: string }) {
  if (searchParams.bulan || searchParams.tahun) {
    return resolvePeriod(searchParams.bulan, searchParams.tahun);
  }
  const saved = cookies().get(PERIOD_COOKIE)?.value; // format "M-YYYY"
  const [m, y] = saved?.split("-") ?? [];
  return resolvePeriod(m, y);
}
