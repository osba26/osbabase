// Tipe ini mencerminkan skema LIVE di Supabase (lihat supabase/migrations/0001_init.sql).

export type UserRole = "super_admin" | "admin" | "kesantrian";
export type FinanceType = "income" | "expense";
export type ProgramStatus = "planned" | "in_progress" | "done" | "cancelled";
export type DivisionRole =
  | "ketua"
  | "wakil"
  | "sekretaris"
  | "bendahara"
  | "anggota";

/** Daftar kelas yang valid (sesuai CHECK constraint di DB). */
export const CLASSES = [
  "7A", "7B", "8A", "8B", "9A", "9B",
  "10A", "10B", "11A", "11B", "12A", "12B",
] as const;
export type ClassName = (typeof CLASSES)[number];

export interface Division {
  id: string;
  name: string;
  slug: string;
  color: string;
  description: string | null;
  /** Kriteria penilaian anggota divisi — teks bebas, dipakai di laporan PDF. */
  criteria: string | null;
  /** Foto profil qism di Supabase Storage. Kosong = pakai inisial nama. */
  photo_url: string | null;
  created_at: string;
}

/** Teks laporan yang bisa diedit dari halaman Pengaturan (prakata, penutup, dll). */
export interface AppText {
  key: string;
  value: string;
  updated_at: string;
}

/** Profil pengguna aplikasi (ter-link ke auth.users). */
export interface User {
  id: string;
  full_name: string;
  role: UserRole;
  division_id: string | null;
  created_at: string;
  divisions?: Division | null;
}

/** Santri — punya kelas, tidak terikat divisi. */
export interface Santri {
  id: string;
  full_name: string;
  class: ClassName;
  created_at: string;
  deleted_at: string | null;
}

/** Anggota divisi (pengurus OSBA) — terikat divisi, tidak punya kelas. */
export interface DivisionMember {
  id: string;
  division_id: string;
  name: string;
  role_in_division: DivisionRole;
  joined_month: number;
  joined_year: number;
  is_active: boolean;
  created_at: string;
  month: number | null;
  year: number | null;
  divisions?: Division | null;
}

/** Kinerja anggota divisi per bulan (0–100). */
export interface MemberPerformance {
  id: string;
  division_id: string;
  member_id: string;
  month: number;
  year: number;
  performance_pct: number;
  notes: string | null;
  created_at: string;
  division_members?: DivisionMember | null;
  divisions?: Division | null;
}

/**
 * Pelanggaran anggota OSBA — kumulatif per anggota per kategori divisi per bulan.
 * `division_id` = divisi anggota; `category_division_id` = divisi yang mencatat pelanggaran.
 */
export interface MemberViolation {
  id: string;
  division_id: string;
  member_id: string;
  category_division_id: string;
  count: number;
  month: number;
  year: number;
  created_at: string;
  updated_at: string;
  division_members?: DivisionMember | null;
}

/** Pelanggaran santri — agregat per kelas per divisi per bulan (tanpa nama & poin). */
export interface ClassViolation {
  id: string;
  class: ClassName;
  division_id: string;
  count: number;
  month: number;
  year: number;
  created_at: string;
  updated_at: string;
  divisions?: Division | null;
}

/**
 * Berapa minggu aturan sebuah divisi berjalan pada bulan tertentu (1–5).
 * Murni keterangan — tidak ikut menghitung total pelanggaran.
 */
export interface DivisionRuleWeeks {
  id: string;
  division_id: string;
  weeks: number;
  month: number;
  year: number;
  created_at: string;
  updated_at: string;
  divisions?: Division | null;
}

/**
 * Batas pelanggaran per divisi per bulan.
 * `month`/`year` null = nilai bawaan warisan sebelum batas dibuat per bulan.
 */
export interface ViolationLimit {
  id: string;
  division_id: string;
  monthly_limit: number;
  month: number | null;
  year: number | null;
  updated_at: string;
  divisions?: Division | null;
}

/** Santri yang melebihi batas pelanggaran pada bulan tertentu. */
export interface ViolationExceed {
  id: string;
  santri_id: string;
  division_id: string;
  count: number;
  month: number;
  year: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  santri?: Santri | null;
  divisions?: Division | null;
}

export interface WorkProgram {
  id: string;
  division_id: string | null;
  title: string;
  target: string | null;
  pic: string | null;
  status: ProgramStatus;
  progress: number;
  created_at: string;
  deleted_at: string | null;
  month: number | null;
  year: number | null;
  divisions?: Division | null;
}

export interface ProgramNote {
  id: string;
  program_id: string;
  note: string;
  month: number;
  year: number;
  created_by: string | null;
  created_at: string;
}

export interface ProgramProgressHistory {
  id: string;
  program_id: string;
  progress: number;
  status: ProgramStatus;
  month: number;
  year: number;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  division_id: string | null;
  name: string;
  condition: string;
  quantity: number;
  location: string | null;
  pic: string | null;
  created_at: string;
  deleted_at: string | null;
  month: number | null;
  year: number | null;
  divisions?: Division | null;
}

export interface FinanceTransaction {
  id: string;
  type: FinanceType;
  amount: number;
  category: string;
  description: string | null;
  occurred_on: string;
  month: number | null;
  year: number | null;
  proof_url: string | null;
  created_by: string | null;
  created_at: string;
  deleted_at: string | null;
}

export interface FinanceBalance {
  total_income: number;
  total_expense: number;
  balance: number;
}

export interface AuditLog {
  id: number;
  actor: string | null;
  table_name: string;
  action: string;
  row_id: string | null;
  changes: Record<string, unknown> | null;
  created_at: string;
}

export interface MonthlyArchive {
  id: string;
  type: string;
  month: number;
  year: number;
  data: Record<string, unknown> | null;
  generated_at: string;
}
