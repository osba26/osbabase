"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { getReportData } from "@/lib/reports/get-report-data";
import { z } from "zod";

const schema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

/**
 * Bekukan snapshot laporan bulan tertentu ke monthly_archives.data (jsonb),
 * supaya tetap bisa diunduh persis seperti saat itu meski data live berubah.
 */
export async function generateArchive(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = schema.parse({
    month: formData.get("month"),
    year: formData.get("year"),
  });

  const data = await getReportData(parsed.month, parsed.year);

  await supabase.from("monthly_archives").upsert(
    {
      type: "laporan_bulanan",
      month: parsed.month,
      year: parsed.year,
      data: data as unknown as Record<string, unknown>,
      generated_at: new Date().toISOString(),
    },
    { onConflict: "type,month,year" }
  );

  revalidatePath("/arsip");
}

export async function deleteArchive(formData: FormData) {
  await requireRole(["super_admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  await supabase.from("monthly_archives").delete().eq("id", id);

  revalidatePath("/arsip");
}
