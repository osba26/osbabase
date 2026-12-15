"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { CLASSES } from "@/types/database";
import { pushSheets } from "@/lib/sheets/push";
import { z } from "zod";

const classViolationSchema = z.object({
  class: z.enum(CLASSES),
  division_id: z.string().min(1),
  count: z.coerce.number().int().min(0),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

/**
 * Catat pelanggaran satu kelas untuk satu divisi pada satu bulan.
 * Tabel `class_violations` unik per (class, division_id, month, year).
 * Kalau kombinasi itu sudah ada di bulan yang sama, jumlahnya DITAMBAHKAN
 * (kumulatif) — bukan ditimpa — sesuai perilaku aplikasi yang sudah berjalan.
 */
export async function saveClassViolation(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = classViolationSchema.parse({
    class: formData.get("class"),
    division_id: formData.get("division_id"),
    count: formData.get("count"),
    month: formData.get("month"),
    year: formData.get("year"),
  });

  const { data: existing } = await supabase
    .from("class_violations")
    .select("id, count")
    .eq("class", parsed.class)
    .eq("division_id", parsed.division_id)
    .eq("month", parsed.month)
    .eq("year", parsed.year)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("class_violations")
      .update({
        count: existing.count + parsed.count,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    await supabase.from("class_violations").insert({
      class: parsed.class,
      division_id: parsed.division_id,
      count: parsed.count,
      month: parsed.month,
      year: parsed.year,
    });
  }

  revalidatePath("/pelanggaran");
  revalidatePath("/batas-pelanggaran");
  revalidatePath("/dashboard");
  revalidatePath("/divisi", "layout");
  await pushSheets({
    divisionId: parsed.division_id,
    month: parsed.month,
    year: parsed.year,
  });
}

const ruleWeeksSchema = z.object({
  division_id: z.string().min(1),
  weeks: z.coerce.number().int().min(1).max(5),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

/**
 * Simpan berapa minggu aturan divisi ini berjalan pada bulan terpilih.
 * Murni keterangan — tidak mengubah angka pelanggaran mana pun.
 */
export async function saveRuleWeeks(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = ruleWeeksSchema.parse({
    division_id: formData.get("division_id"),
    weeks: formData.get("weeks"),
    month: formData.get("month"),
    year: formData.get("year"),
  });

  await supabase.from("division_rule_weeks").upsert(
    {
      division_id: parsed.division_id,
      weeks: parsed.weeks,
      month: parsed.month,
      year: parsed.year,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "division_id,month,year" }
  );

  revalidatePath("/pelanggaran");
}

export async function deleteClassViolation(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  // Dibaca lebih dulu: sesudah delete, divisi & periode baris ini hilang,
  // padahal keduanya menentukan workbook mana yang harus didorong.
  const { data: before } = await supabase
    .from("class_violations")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase.from("class_violations").delete().eq("id", id);

  revalidatePath("/pelanggaran");
  revalidatePath("/batas-pelanggaran");
  revalidatePath("/dashboard");
  revalidatePath("/divisi", "layout");
  if (before) {
    await pushSheets({
      divisionId: before.division_id,
      month: before.month,
      year: before.year,
    });
  }
}
