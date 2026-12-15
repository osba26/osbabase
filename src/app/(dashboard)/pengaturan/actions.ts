"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { toAuthEmail } from "@/lib/utils";
import { DEFAULT_REPORT_TEXTS, FACTORY_RESET_PHRASE } from "@/lib/report-defaults";
import { z } from "zod";

const createAccountSchema = z.object({
  identifier: z.string().min(1, "Email/username wajib diisi"),
  full_name: z.string().min(1, "Nama wajib diisi"),
  password: z.string().min(6, "Password minimal 6 karakter"),
  role: z.enum(["super_admin", "admin", "kesantrian"]),
});

/**
 * Buat akun baru: user Supabase Auth + baris profil di public.users.
 * Pakai admin client karena butuh auth.admin.createUser (service role).
 */
export async function createAccount(formData: FormData) {
  await requireRole(["super_admin"]);
  const supabase = createAdminClient();

  const parsed = createAccountSchema.parse({
    identifier: formData.get("identifier"),
    full_name: formData.get("full_name"),
    password: formData.get("password"),
    role: formData.get("role"),
  });

  const email = toAuthEmail(parsed.identifier);

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: parsed.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.full_name, role: parsed.role },
  });

  if (error || !data.user) {
    throw new Error(error?.message ?? "Gagal membuat akun");
  }

  // Trigger handle_new_user() otomatis membuat baris users dengan role
  // default "kesantrian" — timpa dengan role & nama yang sebenarnya dipilih.
  await supabase
    .from("users")
    .upsert(
      { id: data.user.id, full_name: parsed.full_name, role: parsed.role },
      { onConflict: "id" }
    );

  revalidatePath("/pengaturan");
}

const updateRoleSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["super_admin", "admin", "kesantrian"]),
});

export async function updateAccountRole(formData: FormData) {
  await requireRole(["super_admin"]);
  const supabase = createAdminClient();

  const parsed = updateRoleSchema.parse({
    id: formData.get("id"),
    role: formData.get("role"),
  });

  await supabase.from("users").update({ role: parsed.role }).eq("id", parsed.id);

  revalidatePath("/pengaturan");
}

export async function deleteAccount(formData: FormData) {
  const actor = await requireRole(["super_admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  if (id === actor.id) {
    throw new Error("Tidak bisa menghapus akun sendiri yang sedang login");
  }

  // Hapus dari auth.users; trigger/FK cascade membersihkan public.users.
  await supabase.auth.admin.deleteUser(id);

  revalidatePath("/pengaturan");
}

// ------------------------------------------------- Teks laporan (untuk PDF)

/** Simpan satu teks laporan (prakata, penutup, tanda tangan, dll). */
export async function saveText(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const key = formData.get("key") as string;
  const value = (formData.get("value") as string) ?? "";

  await supabase
    .from("app_texts")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });

  revalidatePath("/pengaturan");
}

/** Kembalikan SATU teks laporan ke nilai bawaan. */
export async function resetText(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const key = formData.get("key") as string;
  const value = DEFAULT_REPORT_TEXTS[key];
  if (value === undefined) throw new Error(`Tidak ada nilai bawaan untuk "${key}"`);

  await supabase
    .from("app_texts")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });

  revalidatePath("/pengaturan");
}

/** Kembalikan SEMUA teks laporan ke nilai bawaan sekaligus. */
export async function resetAllTexts() {
  await requireRole(["super_admin"]);
  const supabase = createAdminClient();

  const now = new Date().toISOString();
  await supabase.from("app_texts").upsert(
    Object.entries(DEFAULT_REPORT_TEXTS).map(([key, value]) => ({
      key,
      value,
      updated_at: now,
    })),
    { onConflict: "key" }
  );

  revalidatePath("/pengaturan");
}

// ------------------------------------------------- Zona Berbahaya: Reset Pabrik

/**
 * Hapus PERMANEN seluruh data operasional (santri, anggota divisi, kinerja,
 * pelanggaran, batas pelanggaran, program kerja, inventaris, keuangan, arsip)
 * dan kembalikan teks laporan ke bawaan.
 *
 * SENGAJA TIDAK disentuh: akun (users/auth), divisions, audit_logs (justru
 * akan mencatat DELETE ini lewat trigger yang sudah ada), spreadsheet_config
 * (Integrasi Sheet) — sesuai permintaan eksplisit.
 *
 * Dua lapis pengaman: hanya super_admin (requireRole) DAN kalimat konfirmasi
 * harus diketik ulang persis di form (dicek lagi di sini, bukan cuma di UI).
 */
export async function factoryReset(formData: FormData) {
  await requireRole(["super_admin"]);
  const supabase = createAdminClient();

  const confirm = (formData.get("confirm") as string) ?? "";
  if (confirm.trim() !== FACTORY_RESET_PHRASE) {
    throw new Error(`Kalimat konfirmasi tidak cocok. Ketik persis: "${FACTORY_RESET_PHRASE}"`);
  }

  // Urutan: anak dulu baru induk. Sebagian besar sudah cascade lewat FK,
  // tapi dihapus eksplisit satu-satu supaya tidak bergantung diam-diam
  // pada constraint yang bisa berubah di migrasi berikutnya.
  const matchAll = (table: string) =>
    supabase.from(table).delete().not("id", "is", null);

  const results = await Promise.all(
    [
      "member_performance",
      "member_violations",
      "violation_exceed",
      "program_notes",
      "program_progress_history",
      "class_violations",
      "violation_limits",
      "division_rule_weeks",
      "work_programs",
      "inventory_items",
      "finance_transactions",
      "monthly_archives",
      "division_members",
      "santri",
    ].map((table) => matchAll(table).then((r) => ({ table, error: r.error })))
  );

  const failed = results.filter((r) => r.error);
  if (failed.length > 0) {
    throw new Error(
      "Gagal menghapus sebagian tabel: " +
        failed.map((f) => `${f.table} (${f.error!.message})`).join("; ")
    );
  }

  // Teks laporan dikembalikan ke bawaan, bukan dihapus — supaya PDF tidak
  // mendadak kosong tanpa salam/tanda tangan sama sekali.
  const now = new Date().toISOString();
  await supabase.from("app_texts").upsert(
    Object.entries(DEFAULT_REPORT_TEXTS).map(([key, value]) => ({ key, value, updated_at: now })),
    { onConflict: "key" }
  );

  // Kriteria penilaian per divisi ikut dikosongkan (isinya data operasional
  // yang ditulis pengurus, walau baris/tabel divisions sendiri dipertahankan).
  await supabase.from("divisions").update({ criteria: null }).not("id", "is", null);

  revalidatePath("/", "layout");
}

/** Simpan kriteria penilaian anggota untuk satu divisi (dipakai di PDF). */
export async function saveDivisionCriteria(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const id = formData.get("division_id") as string;
  const criteria = (formData.get("criteria") as string) ?? "";

  await supabase.from("divisions").update({ criteria }).eq("id", id);

  revalidatePath("/pengaturan");
  revalidatePath("/divisi", "layout");
}
