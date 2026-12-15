/**
 * Nilai bawaan teks laporan — satu sumber kebenaran untuk tombol
 * "Reset ke Default" di halaman Pengaturan. Isinya disamakan dengan
 * migrasi 0003 & 0006 supaya reset benar-benar mengembalikan
 * kondisi awal, bukan mengosongkan begitu saja.
 */
export const DEFAULT_REPORT_TEXTS: Record<string, string> = {
  laporan_salam: "السلام عليكم و رحمة الله و بركاته",

  laporan_prakata: `Segala puji bagi Allah yang telah membimbing kami hingga bisa menjalankan organisasi ini dengan baik, adil, dan mendidik. Shalawat serta salam selalu kita curahkan kepada baginda Nabi besar Muhammad Shallallahu Alaihi Wa Sallam.

Dalam setiap program butuh adanya perencanaan. Dalam setiap pekerjaan butuh adanya pengorbanan. Dan dalam setiap amanah pasti ada tanggung jawabnya. Tujuannya adalah akurasi, efisiensi, dan transparansi program yang berjalan selama ini.

Oleh karena itu, kami Organisasi Santri Babussalam (OSBA) melaporkan hasil kinerja kami. Semoga Allah mengampuni segala kekurangan dan menerima semua kebaikan kita. Laporan ini kami buat sebagai bahan evaluasi untuk perbaikan ke depannya.`,

  laporan_penutup:
    "Demikian laporan ini kami susun sebagai bentuk pertanggungjawaban dan bahan evaluasi. Kami memohon maaf atas segala kekurangan, dan berharap laporan ini bermanfaat untuk kemajuan organisasi.",

  laporan_ttd_1: "Ketua OSBA",
  laporan_ttd_2: "Wakil Ketua OSBA",
  laporan_ttd_3: "Sekretaris I",
  laporan_ttd_4: "Sekretaris II",

  // Dua blok catatan memang sengaja kosong: kalau kosong, PDF menyisakan
  // kotak garis putus-putus untuk ditulis tangan.
  laporan_catatan_osba: "",
  laporan_catatan_pembina: "",
};

/** Batas pelanggaran bawaan bila divisi belum pernah diatur. */
export const DEFAULT_MONTHLY_LIMIT = 10;

/**
 * Kalimat yang wajib diketik ulang persis sebelum Reset Pabrik dijalankan.
 * Ditaruh di modul biasa (bukan file "use server") karena dipakai di
 * client component sekaligus di server action, dan file "use server" cuma
 * boleh mengekspor async function.
 */
export const FACTORY_RESET_PHRASE = "HAPUS SEMUA DATA";

/**
 * Apakah sebuah teks masih sama dengan nilai bawaannya?
 *
 * Perbandingan mengabaikan beda akhir baris (CRLF vs LF) dan spasi di ujung.
 * Nilai bawaan di database berasal dari file migrasi yang tersimpan dengan
 * akhir baris Windows (\r\n), sedangkan konstanta di sini memakai \n — tanpa
 * normalisasi, teks yang sebenarnya masih asli akan salah dianggap "diubah".
 */
export function isDefaultText(key: string, value: string): boolean {
  const def = DEFAULT_REPORT_TEXTS[key];
  if (def === undefined) return false;
  const norm = (s: string) => s.replace(/\r\n/g, "\n").trim();
  return norm(value) === norm(def);
}
