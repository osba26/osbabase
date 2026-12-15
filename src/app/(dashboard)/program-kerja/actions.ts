"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { pushSheets, pushSheetsBatch } from "@/lib/sheets/push";

const programSchema = z.object({
  title: z.string().min(1, "Judul wajib diisi"),
  division_id: z.string().optional(),
  target: z.string().optional(),
  pic: z.string().optional(),
  status: z.enum(["planned", "in_progress", "done", "cancelled"]),
  progress: z.coerce.number().int().min(0).max(100),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export async function createProgram(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = programSchema.parse({
    title: formData.get("title"),
    division_id: formData.get("division_id") || undefined,
    target: formData.get("target") || undefined,
    pic: formData.get("pic") || undefined,
    status: formData.get("status"),
    progress: formData.get("progress"),
    month: formData.get("month"),
    year: formData.get("year"),
  });

  await supabase.from("work_programs").insert({
    title: parsed.title,
    division_id: parsed.division_id ?? null,
    target: parsed.target ?? null,
    pic: parsed.pic ?? null,
    status: parsed.status,
    progress: parsed.progress,
    month: parsed.month,
    year: parsed.year,
  });

  revalidatePath("/program-kerja");
  revalidatePath("/dashboard");
  revalidatePath("/divisi", "layout");
  // Program tanpa divisi tidak muncul di workbook mana pun (tiap workbook
  // difilter per divisi), jadi tidak ada yang perlu didorong.
  if (parsed.division_id) {
    await pushSheets({
      divisionId: parsed.division_id,
      month: parsed.month,
      year: parsed.year,
    });
  }
}

export async function updateProgram(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const parsed = programSchema.parse({
    title: formData.get("title"),
    division_id: formData.get("division_id") || undefined,
    target: formData.get("target") || undefined,
    pic: formData.get("pic") || undefined,
    status: formData.get("status"),
    progress: formData.get("progress"),
    month: formData.get("month"),
    year: formData.get("year"),
  });

  // Divisi/periode lama dibaca sebelum update: program yang dipindah harus
  // hilang dari workbook asalnya, bukan hanya muncul di tujuan.
  const { data: before } = await supabase
    .from("work_programs")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase
    .from("work_programs")
    .update({
      title: parsed.title,
      division_id: parsed.division_id ?? null,
      target: parsed.target ?? null,
      pic: parsed.pic ?? null,
      status: parsed.status,
      progress: parsed.progress,
      month: parsed.month,
      year: parsed.year,
    })
    .eq("id", id);

  // Catat riwayat progres agar perkembangan per bulan terlacak
  await supabase.from("program_progress_history").insert({
    program_id: id,
    progress: parsed.progress,
    status: parsed.status,
    month: parsed.month,
    year: parsed.year,
  });

  revalidatePath("/program-kerja");
  revalidatePath("/dashboard");
  revalidatePath("/divisi", "layout");
  // Program tanpa divisi tidak muncul di workbook mana pun (tiap workbook
  // difilter per divisi), jadi target seperti itu dibuang.
  await pushSheetsBatch(
    [
      { divisionId: parsed.division_id ?? null, month: parsed.month, year: parsed.year },
      ...(before
        ? [{ divisionId: before.division_id, month: before.month, year: before.year }]
        : []),
    ].filter((t) => t.divisionId)
  );
}

export async function softDeleteProgram(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  // Divisi & periode dibaca sebelum ditandai hapus — keduanya menentukan
  // workbook mana yang harus disegarkan.
  const { data: before } = await supabase
    .from("work_programs")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase
    .from("work_programs")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  revalidatePath("/program-kerja");
  revalidatePath("/dashboard");
  revalidatePath("/divisi", "layout");
  if (before?.division_id) {
    await pushSheets({
      divisionId: before.division_id,
      month: before.month,
      year: before.year,
    });
  }
}

/** Salin program kerja aktif ke bulan berikutnya agar tetap terbaca saat pindah bulan. */
export async function copyProgramsToNextPeriod(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const month = Number(formData.get("month"));
  const year = Number(formData.get("year"));
  const toMonth = month === 12 ? 1 : month + 1;
  const toYear = month === 12 ? year + 1 : year;

  const [{ data: source }, { data: existing }] = await Promise.all([
    supabase
      .from("work_programs")
      .select("*")
      .is("deleted_at", null)
      .eq("month", month)
      .eq("year", year)
      .neq("status", "done")
      .neq("status", "cancelled"),
    supabase
      .from("work_programs")
      .select("title, division_id")
      .is("deleted_at", null)
      .eq("month", toMonth)
      .eq("year", toYear),
  ]);

  const already = new Set(
    ((existing ?? []) as { title: string; division_id: string | null }[]).map(
      (e) => `${e.division_id ?? ""}|${e.title}`
    )
  );

  const rows = ((source ?? []) as {
    division_id: string | null;
    title: string;
    target: string | null;
    pic: string | null;
    status: string;
    progress: number;
  }[]).filter((r) => !already.has(`${r.division_id ?? ""}|${r.title}`));

  if (rows.length > 0) {
    await supabase.from("work_programs").insert(
      rows.map((r) => ({
        division_id: r.division_id,
        title: r.title,
        target: r.target,
        pic: r.pic,
        status: r.status,
        progress: r.progress,
        month: toMonth,
        year: toYear,
      }))
    );
  }

  revalidatePath("/program-kerja");
  // Satu tekan bisa menyalin program milik banyak divisi sekaligus.
  await pushSheetsBatch(
    rows
      .filter((r) => r.division_id)
      .map((r) => ({ divisionId: r.division_id, month: toMonth, year: toYear }))
  );
}
