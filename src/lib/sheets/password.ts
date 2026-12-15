import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Password akses spreadsheet per workbook.
 *
 * Disimpan sebagai hash scrypt, bukan teks biasa: kalau isi tabel
 * `spreadsheet_config` bocor, passwordnya tetap tidak terbaca. scrypt dipilih
 * karena sudah ada di Node (tanpa dependensi baru) dan sengaja lambat, jadi
 * menebak password satu per satu jadi mahal.
 *
 * Verifikasi selalu di server. Apps Script hanya mengirim apa yang diketik
 * pengguna dan menerima "boleh / tidak boleh" — passwordnya sendiri tidak
 * pernah ada di dalam kode skrip, sehingga membaca kode skrip (yang bisa
 * dilakukan siapa pun dengan akses edit) tidak membocorkan apa pun.
 */

const KEYLEN = 64;
const FORMAT = "scrypt";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, KEYLEN).toString("hex");
  return `${FORMAT}$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;

  const [format, salt, hash] = stored.split("$");
  if (format !== FORMAT || !salt || !hash) return false;

  const expected = Buffer.from(hash, "hex");
  // Dipangkas seperti saat disimpan (saveAccessPassword memakai trim()).
  // Tanpa ini, spasi di ujung yang ikut terketik — sering dari keyboard HP —
  // membuat password yang benar ditolak sebagai "Password salah".
  const actual = scryptSync(password.trim(), salt, expected.length);
  // timingSafeEqual: membandingkan dengan === akan berhenti di karakter
  // pertama yang beda, dan selisih waktunya bisa dipakai menebak isi hash.
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
