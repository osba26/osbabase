"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { CLASSES } from "@/types/database";
import { z } from "zod";

const limitSchema = z.object({
  division_id: z.string().min(1),
  monthly_limit: z.coerce.number().int().min(0),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

/** Ubah batas pelanggaran satu divisi untuk SATU bulan tertentu. */
export async function updateLimit(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = limitSchema.parse({
    division_id: formData.get("division_id"),
    monthly_limit: formData.get("monthly_limit"),
    month: formData.get("month"),
    year: formData.get("year"),
  });

  await supabase.from("violation_limits").upsert(
    {
      division_id: parsed.division_id,
      monthly_limit: parsed.monthly_limit,
      month: parsed.month,
      year: parsed.year,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "division_id,month,year" }
  );

  revalidatePath("/batas-pelanggaran");
}

/**
 * Reset batas SATU divisi untuk bulan ini: baris khusus bulan tsb dihapus,
 * sehingga nilainya kembali mengikuti warisan bulan sebelumnya / bawaan.
 */
export async function resetLimit(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const division_id = formData.get("division_id") as string;
  const month = Number(formData.get("month"));
  const year = Number(formData.get("year"));

  await supabase
    .from("violation_limits")
    .delete()
    .eq("division_id", division_id)
    .eq("month", month)
    .eq("year", year);

  revalidatePath("/batas-pelanggaran");
}

/** Reset batas SEMUA divisi pada bulan ini ke nilai bawaan/warisan. */
export async function resetAllLimits(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const month = Number(formData.get("month"));
  const year = Number(formData.get("year"));

  await supabase
    .from("violation_limits")
    .delete()
    .eq("month", month)
    .eq("year", year);

  revalidatePath("/batas-pelanggaran");
}

const exceedSchema = z.object({
  santri_id: z.string().min(1),
  division_id: z.string().min(1),
  count: z.coerce.number().int().min(0),
  notes: z.string().optional(),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

/** Catat santri yang melebihi batas pelanggaran pada bulan tertentu. */
export async function saveExceed(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = exceedSchema.parse({
    santri_id: formData.get("santri_id"),
    division_id: formData.get("division_id"),
    count: formData.get("count"),
    notes: formData.get("notes") || undefined,
    month: formData.get("month"),
    year: formData.get("year"),
  });

  await supabase.from("violation_exceed").upsert(
    {
      santri_id: parsed.santri_id,
      division_id: parsed.division_id,
      count: parsed.count,
      notes: parsed.notes ?? null,
      month: parsed.month,
      year: parsed.year,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "santri_id,division_id,month,year" }
  );

  revalidatePath("/batas-pelanggaran");
}

const exceedByNameSchema = z.object({
  santri_name: z.string().min(1, "Nama santri wajib diisi"),
  class: z.enum(CLASSES).optional(),
  division_id: z.string().min(1),
  count: z.coerce.number().int().min(0),
  notes: z.string().optional(),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

/**
 * Catat santri melebihi batas lewat nama (ketik/cari), bukan pilih dari daftar.
 * Kalau nama sudah ada di Data Santri (cocok persis, tanpa peduli huruf besar/kecil),
 * pakai santri itu. Kalau belum ada, daftarkan santri baru dengan kelas yang dipilih.
 */
export async function saveExceedByName(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = exceedByNameSchema.parse({
    santri_name: formData.get("santri_name"),
    class: formData.get("class") || undefined,
    division_id: formData.get("division_id"),
    count: formData.get("count"),
    notes: formData.get("notes") || undefined,
    month: formData.get("month"),
    year: formData.get("year"),
  });

  const name = parsed.santri_name.trim();

  const { data: existing } = await supabase
    .from("santri")
    .select("id")
    .is("deleted_at", null)
    .ilike("full_name", name)
    .maybeSingle();

  let santriId = existing?.id as string | undefined;

  if (!santriId) {
    if (!parsed.class) {
      throw new Error(
        "Santri belum terdaftar — pilih kelas untuk mendaftarkan santri baru"
      );
    }
    const { data: created, error } = await supabase
      .from("santri")
      .insert({ full_name: name, class: parsed.class })
      .select("id")
      .single();
    if (error || !created) throw error ?? new Error("Gagal mendaftarkan santri baru");
    santriId = created.id;
  }

  await supabase.from("violation_exceed").upsert(
    {
      santri_id: santriId,
      division_id: parsed.division_id,
      count: parsed.count,
      notes: parsed.notes ?? null,
      month: parsed.month,
      year: parsed.year,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "santri_id,division_id,month,year" }
  );

  revalidatePath("/batas-pelanggaran");
  revalidatePath("/santri");
}

export async function deleteExceed(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  await supabase.from("violation_exceed").delete().eq("id", id);

  revalidatePath("/batas-pelanggaran");
}
