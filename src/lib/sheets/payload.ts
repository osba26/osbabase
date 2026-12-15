import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Isi workbook spreadsheet untuk satu cakupan + satu periode.
 *
 * Satu-satunya sumber bentuk data spreadsheet: dipakai oleh endpoint tarik
 * (`/api/sheets/[token]`, dipanggil Apps Script lewat trigger waktu) dan oleh
 * push instan (`pushSheets`, dipanggil server action setiap ada CRUD). Kalau
 * keduanya punya query sendiri, tab hasil tarik dan hasil push bisa berbeda
 * kolom — karena itu digabung di sini.
 *
 * Kunci objek = nama tab di spreadsheet.
 */
export type SheetPayload = Record<string, Record<string, unknown>[]>;

/**
 * Terjemahan nilai enum. Kata-katanya disamakan PERSIS dengan label di web
 * (`statusLabels` di program-kerja/page.tsx, opsi `<option>` di form
 * inventaris & keuangan) supaya pengurus tidak menemui dua istilah berbeda
 * untuk hal yang sama antara aplikasi dan spreadsheet.
 */
const JENIS_KEUANGAN: Record<string, string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
};

const STATUS_PROGRAM: Record<string, string> = {
  planned: "Direncanakan",
  in_progress: "Berjalan",
  done: "Selesai",
  cancelled: "Dibatalkan",
};

const KONDISI_BARANG: Record<string, string> = {
  baik: "Baik",
  "rusak ringan": "Rusak Ringan",
  "rusak berat": "Rusak Berat",
};

const JABATAN: Record<string, string> = {
  ketua: "Ketua",
  wakil: "Wakil",
  sekretaris: "Sekretaris",
  bendahara: "Bendahara",
  anggota: "Anggota",
};

/** Huruf pertama jadi kapital — untuk nilai yang belum ada di kamus. */
function kapital(teks: string): string {
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

/**
 * Terjemahkan lewat kamus.
 *
 * Nilai yang tidak terdaftar TIDAK dibuang, hanya dirapikan huruf awalnya.
 * Kolom `condition` bertipe teks bebas di database, dan status baru bisa
 * ditambahkan kapan saja — mengosongkan sel karena kamusnya belum diperbarui
 * jauh lebih buruk daripada menampilkan kata aslinya.
 */
function lewatKamus(kamus: Record<string, string>) {
  return (nilai: unknown): unknown => {
    if (typeof nilai !== "string" || nilai === "") return nilai;
    return kamus[nilai.toLowerCase()] ?? kapital(nilai);
  };
}

/** Boolean jadi kata, bukan TRUE/FALSE. */
function yaTidak(nilai: unknown): unknown {
  if (typeof nilai !== "boolean") return nilai;
  return nilai ? "Ya" : "Tidak";
}

interface ColumnSpec {
  /** Judul kolom yang terlihat di spreadsheet. */
  judul: string;
  /** Pengubah isi sel. Tanpa ini nilainya dikirim apa adanya. */
  nilai?: (v: unknown) => unknown;
}

/**
 * Nama kolom database → tampilan kolom di spreadsheet, per tab.
 *
 * Peta ini menentukan TIGA hal sekaligus: judul kolom, urutannya, dan
 * terjemahan isinya. Penulis tab di Apps Script mengambil header dari
 * `Object.keys` baris pertama, jadi urutan kunci di sini adalah urutan kolom
 * yang terlihat pengurus. Kolom database yang tidak terdaftar di sini tetap
 * ikut terkirim dengan nama aslinya — supaya menambah kolom baru di query
 * tidak diam-diam menghilangkan datanya dari spreadsheet.
 *
 * `occurred_on` sengaja TIDAK diformat jadi "1 September 2026": Google Sheets
 * mengenali `YYYY-MM-DD` sebagai tanggal sungguhan, jadi bisa diurutkan,
 * difilter, dan dipakai di formula. Mengubahnya jadi teks berbahasa Indonesia
 * akan mematikan semua itu; tampilannya lebih baik diatur lewat Format >
 * Number > Date di spreadsheet.
 */
const HEADERS: Record<string, Record<string, ColumnSpec>> = {
  Keuangan: {
    occurred_on: { judul: "Tanggal" },
    type: { judul: "Jenis", nilai: lewatKamus(JENIS_KEUANGAN) },
    amount: { judul: "Nominal" },
    category: { judul: "Kategori" },
    description: { judul: "Keterangan" },
  },
  Santri: {
    full_name: { judul: "Nama Santri" },
    class: { judul: "Kelas" },
  },
  "Pelanggaran Kelas": {
    class: { judul: "Kelas" },
    count: { judul: "Jumlah Pelanggaran" },
  },
  "Pelanggaran Anggota": {
    anggota: { judul: "Nama Anggota" },
    count: { judul: "Jumlah Pelanggaran" },
  },
  "Program Kerja": {
    title: { judul: "Program Kerja" },
    target: { judul: "Target" },
    pic: { judul: "Penanggung Jawab" },
    status: { judul: "Status", nilai: lewatKamus(STATUS_PROGRAM) },
    progress: { judul: "Progres (%)" },
  },
  Inventaris: {
    name: { judul: "Nama Barang" },
    quantity: { judul: "Jumlah" },
    condition: { judul: "Kondisi", nilai: lewatKamus(KONDISI_BARANG) },
    location: { judul: "Lokasi" },
    pic: { judul: "Penanggung Jawab" },
  },
  "Anggota Divisi": {
    name: { judul: "Nama Anggota" },
    role_in_division: { judul: "Jabatan", nilai: lewatKamus(JABATAN) },
    is_active: { judul: "Aktif", nilai: yaTidak },
  },
  "Kinerja Anggota": {
    anggota: { judul: "Nama Anggota" },
    performance_pct: { judul: "Kinerja (%)" },
    notes: { judul: "Catatan" },
  },
};

/**
 * Terapkan judul kolom berbahasa Indonesia pada satu tab.
 *
 * Setiap baris dibangun ulang mengikuti urutan peta, dan kolom yang kosong
 * tetap ditulis sebagai `null` — bukan dihilangkan. Kalau kunci sebuah baris
 * berbeda dari baris pertama, Apps Script akan salah menempatkan nilainya ke
 * kolom lain, jadi semua baris harus punya bentuk yang identik.
 */
function applyHeaders(tab: string, rows: Record<string, unknown>[]): Record<string, unknown>[] {
  const map = HEADERS[tab];
  if (!map) return rows;

  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    Object.entries(map).forEach(([dbKey, spec]) => {
      const mentah = row[dbKey] ?? null;
      // Kolom kosong tetap null — jangan diserahkan ke penerjemah, supaya
      // sel kosong tidak berubah jadi tulisan seperti "Null".
      out[spec.judul] = mentah === null || spec.nilai === undefined ? mentah : spec.nilai(mentah);
    });
    // Kolom di luar peta diikutkan apa adanya, di belakang.
    Object.keys(row)
      .filter((k) => !(k in map))
      .forEach((k) => {
        out[k] = row[k];
      });
    return out;
  });
}

/**
 * Ratakan relasi bersarang `division_members(name)` menjadi satu kolom datar
 * `anggota`.
 *
 * Supabase mengembalikan relasi sebagai objek bersarang
 * (`{ count: 2, division_members: { name: "..." } }`), sedangkan penulis tab
 * di Apps Script menulis nilai non-skalar apa pun sebagai JSON. Hasilnya di
 * spreadsheet: header bernama `division_members` dengan isi
 * `{"name":"Hammam Syafiq"}` — bukan nama orangnya.
 *
 * Bentuk relasinya bisa objek atau array tergantung bagaimana Supabase
 * menyimpulkan kardinalitas foreign key, jadi keduanya ditangani.
 */
function flattenMember(rows: Record<string, unknown>[] | null): Record<string, unknown>[] {
  return (rows ?? []).map((row) => {
    const { division_members: relation, ...rest } = row;
    const member = (Array.isArray(relation) ? relation[0] : relation) as
      | { name?: string | null }
      | null
      | undefined;
    // `anggota` ditaruh paling depan: Apps Script mengambil urutan header dari
    // Object.keys baris pertama, jadi urutan di sini adalah urutan kolomnya.
    return { anggota: member?.name ?? "-", ...rest };
  });
}

export async function buildSheetPayload(
  supabase: SupabaseClient,
  divisionId: string | null,
  month: number,
  year: number
): Promise<SheetPayload> {
  if (divisionId === null) {
    // Cakupan "Umum": Keuangan + Santri
    const [{ data: keuangan }, { data: santri }] = await Promise.all([
      supabase
        .from("finance_transactions")
        .select("occurred_on, type, amount, category, description")
        .is("deleted_at", null)
        .eq("month", month)
        .eq("year", year)
        .order("occurred_on"),
      supabase
        .from("santri")
        .select("full_name, class")
        .is("deleted_at", null)
        .order("class")
        .order("full_name"),
    ]);
    return {
      Keuangan: applyHeaders("Keuangan", keuangan ?? []),
      Santri: applyHeaders("Santri", santri ?? []),
    };
  }

  // Cakupan per divisi: 6 tab
  const [
    { data: pelanggaranKelas },
    { data: pelanggaranAnggota },
    { data: program },
    { data: inventaris },
    { data: anggota },
    { data: kinerja },
  ] = await Promise.all([
    supabase
      .from("class_violations")
      .select("class, count")
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year)
      .order("class"),
    supabase
      .from("member_violations")
      .select("count, division_members(name)")
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("work_programs")
      .select("title, target, pic, status, progress")
      .is("deleted_at", null)
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("inventory_items")
      .select("name, quantity, condition, location, pic")
      .is("deleted_at", null)
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("division_members")
      .select("name, role_in_division, is_active")
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year)
      .order("name"),
    supabase
      .from("member_performance")
      .select("performance_pct, notes, division_members(name)")
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year),
  ]);

  return {
    "Pelanggaran Kelas": applyHeaders("Pelanggaran Kelas", pelanggaranKelas ?? []),
    "Pelanggaran Anggota": applyHeaders("Pelanggaran Anggota", flattenMember(pelanggaranAnggota)),
    "Program Kerja": applyHeaders("Program Kerja", program ?? []),
    Inventaris: applyHeaders("Inventaris", inventaris ?? []),
    "Anggota Divisi": applyHeaders("Anggota Divisi", anggota ?? []),
    "Kinerja Anggota": applyHeaders("Kinerja Anggota", flattenMember(kinerja)),
  };
}

export function countRows(payload: SheetPayload): number {
  return Object.values(payload).reduce((sum, rows) => sum + rows.length, 0);
}

/**
 * Periode terakhir yang punya data untuk satu cakupan workbook.
 *
 * Data OSBABASE disimpan per bulan. Kalau tarik/push tanpa periode memakai
 * bulan berjalan, sedangkan bulan ini belum diisi, Apps Script mengosongkan
 * setiap tab lalu menulis 0 baris — spreadsheet yang tadinya berisi tiba-tiba
 * kosong dan integrasinya tampak rusak. Karena itu bawaannya adalah bulan
 * terakhir yang benar-benar berisi data; bulan berjalan hanya dipakai bila
 * belum ada data sama sekali.
 */
export async function latestPeriod(
  supabase: SupabaseClient,
  divisionId: string | null,
  fallback: { month: number; year: number }
): Promise<{ month: number; year: number }> {
  const tables =
    divisionId === null
      ? ["finance_transactions"]
      : ["division_members", "work_programs", "class_violations", "member_performance"];

  const found = await Promise.all(
    tables.map(async (table) => {
      let q = supabase.from(table).select("month, year");
      if (divisionId !== null) q = q.eq("division_id", divisionId);
      if (table === "finance_transactions" || table === "work_programs") {
        q = q.is("deleted_at", null);
      }
      const { data } = await q
        .order("year", { ascending: false })
        .order("month", { ascending: false })
        .limit(1);
      return (data?.[0] as { month: number; year: number } | undefined) ?? null;
    })
  );

  const latest = found
    .filter((p): p is { month: number; year: number } => p !== null)
    .sort((a, b) => b.year - a.year || b.month - a.month)[0];
  return latest ?? fallback;
}
