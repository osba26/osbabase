import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { CLASSES } from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

/** Nama bulan Indonesia dari angka 1–12. */
export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? String(month);
}

/** Bulan & tahun berjalan sebagai integer (sesuai kolom month/year di DB). */
export function currentPeriod(): { month: number; year: number } {
  const d = new Date();
  return { month: d.getMonth() + 1, year: d.getFullYear() };
}

/**
 * Baca periode dari searchParams (`?bulan=7&tahun=2026`) dengan fallback
 * ke bulan berjalan. Kolom month/year di DB bertipe integer.
 */
export function resolvePeriod(
  month: string | undefined,
  year: string | undefined
): { month: number; year: number } {
  const now = currentPeriod();
  const m = Number(month);
  const y = Number(year);
  return {
    month: Number.isInteger(m) && m >= 1 && m <= 12 ? m : now.month,
    year: Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : now.year,
  };
}

/** Konversi periode ke string "YYYY-MM" untuk <input type="month">. */
export function periodToInput(month: number, year: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

/**
 * Filter Supabase `.or(...)`: ambil baris pada periode terpilih, DITAMBAH
 * baris warisan yang `month`-nya NULL (data lama sebelum kolom periode ada).
 * Tanpa ini, baris tanpa penanda bulan tidak akan pernah tampil di bulan mana pun.
 *
 * Pemakaian: `query.or(periodOrLegacy(month, year))`
 */
export function periodOrLegacy(month: number, year: number): string {
  return `and(month.eq.${month},year.eq.${year}),month.is.null`;
}

/** Domain sintetis untuk akun yang dibuat/login pakai username (tanpa email asli). */
export const SYNTHETIC_EMAIL_DOMAIN = "osba.local";

/**
 * Ubah input username/email menjadi email untuk Supabase Auth.
 * - Mengandung "@"  -> dianggap email asli.
 * - Tanpa "@"       -> username, ditambah domain sintetis "@osba.local".
 */
export function toAuthEmail(identifier: string): string {
  const id = identifier.trim().toLowerCase();
  if (id.includes("@")) return id;
  return `${id}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

export function timeAgo(date: string | Date): string {
  const now = new Date();
  const then = new Date(date);
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);

  if (seconds < 60) return "baru saja";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return formatDate(date);
}

/**
 * Pembanding urutan kelas 7A, 7B, …, 12B.
 * `localeCompare` biasa menaruh "10A" sebelum "7A" karena membandingkan huruf.
 */
export function compareClass(a: string, b: string): number {
  const order = CLASSES as readonly string[];
  const ia = order.indexOf(a);
  const ib = order.indexOf(b);
  return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib);
}
