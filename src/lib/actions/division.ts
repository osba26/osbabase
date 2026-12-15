"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { pushSheets, pushSheetsBatch } from "@/lib/sheets/push";

/**
 * Semua server action yang dipakai halaman divisi (`/divisi/[slug]`):
 * anggota, kinerja, pelanggaran anggota, dan salin periode.
 *
 * Sebelumnya tersebar di folder route /anggota, /kinerja, /pelanggaran-anggota
 * yang sekarang sudah dihapus — fiturnya menyatu di halaman divisi.
 */

function refresh() {
  revalidatePath("/divisi", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/statistik");
}

/**
 * Segarkan halaman DAN dorong isi terbaru ke Google Sheet divisi ini.
 * Semua aksi di file ini menyentuh tepat satu divisi pada satu periode,
 * jadi satu pemanggilan sudah cukup.
 */
async function refreshAndPush(divisionId: string, month: number, year: number) {
  refresh();
  await pushSheets({ divisionId, month, year });
}

// ---------------------------------------------------------------- Anggota

const memberSchema = z.object({
  division_id: z.string().min(1, "Divisi wajib dipilih"),
  name: z.string().min(1, "Nama wajib diisi"),
  role_in_division: z.enum(["ketua", "wakil", "sekretaris", "bendahara", "anggota"]),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
  is_active: z.boolean(),
});

export async function createMember(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = memberSchema.parse({
    division_id: formData.get("division_id"),
    name: formData.get("name"),
    role_in_division: formData.get("role_in_division"),
    month: formData.get("month"),
    year: formData.get("year"),
    is_active: formData.get("is_active") === "on",
  });

  const { error } = await supabase.from("division_members").insert({
    division_id: parsed.division_id,
    name: parsed.name,
    role_in_division: parsed.role_in_division,
    // joined_* menandai kapan anggota bergabung; month/year menandai periode data
    joined_month: parsed.month,
    joined_year: parsed.year,
    month: parsed.month,
    year: parsed.year,
    is_active: parsed.is_active,
  });

  // 23505 = unique violation (nama sudah ada di divisi & periode yang sama).
  // Diamkan supaya tidak melempar error ke pengguna — memang tidak boleh ganda.
  if (error && error.code !== "23505") throw error;

  await refreshAndPush(parsed.division_id, parsed.month, parsed.year);
}

export async function updateMember(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const parsed = memberSchema.parse({
    division_id: formData.get("division_id"),
    name: formData.get("name"),
    role_in_division: formData.get("role_in_division"),
    month: formData.get("month"),
    year: formData.get("year"),
    is_active: formData.get("is_active") === "on",
  });

  // Divisi/periode lama dibaca sebelum update: anggota yang dipindah harus
  // hilang dari workbook asalnya, bukan hanya muncul di tujuan.
  const { data: before } = await supabase
    .from("division_members")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase
    .from("division_members")
    .update({
      division_id: parsed.division_id,
      name: parsed.name,
      role_in_division: parsed.role_in_division,
      month: parsed.month,
      year: parsed.year,
      is_active: parsed.is_active,
    })
    .eq("id", id);

  refresh();
  await pushSheetsBatch([
    { divisionId: parsed.division_id, month: parsed.month, year: parsed.year },
    ...(before
      ? [{ divisionId: before.division_id, month: before.month, year: before.year }]
      : []),
  ]);
}

/** division_members tidak punya kolom deleted_at — hapus permanen. */
export async function deleteMember(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  // Divisi & periode dibaca sebelum dihapus; sesudahnya tidak terbaca lagi.
  const { data: before } = await supabase
    .from("division_members")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase.from("division_members").delete().eq("id", id);

  if (before) {
    await refreshAndPush(before.division_id, before.month, before.year);
  } else {
    refresh();
  }
}

// ---------------------------------------------------------------- Kinerja

const perfSchema = z.object({
  member_id: z.string().min(1),
  division_id: z.string().min(1),
  performance_pct: z.coerce.number().int().min(0).max(100),
  notes: z.string().optional(),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

/** Unik per (member_id, month, year) — nilai kinerja DIGANTI, bukan ditambah. */
export async function savePerformance(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = perfSchema.parse({
    member_id: formData.get("member_id"),
    division_id: formData.get("division_id"),
    performance_pct: formData.get("performance_pct"),
    notes: formData.get("notes") || undefined,
    month: formData.get("month"),
    year: formData.get("year"),
  });

  await supabase.from("member_performance").upsert(
    {
      member_id: parsed.member_id,
      division_id: parsed.division_id,
      performance_pct: parsed.performance_pct,
      notes: parsed.notes ?? null,
      month: parsed.month,
      year: parsed.year,
    },
    { onConflict: "member_id,month,year" }
  );

  await refreshAndPush(parsed.division_id, parsed.month, parsed.year);
}

export async function deletePerformance(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  const { data: before } = await supabase
    .from("member_performance")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase.from("member_performance").delete().eq("id", id);

  if (before) {
    await refreshAndPush(before.division_id, before.month, before.year);
  } else {
    refresh();
  }
}

// ------------------------------------------- Pelanggaran anggota OSBA

const mvSchema = z.object({
  member_id: z.string().min(1),
  division_id: z.string().min(1),
  category_division_id: z.string().min(1),
  count: z.coerce.number().int().min(0),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

/**
 * Kalau kombinasi (anggota, divisi pencatat, bulan) sudah ada, jumlahnya
 * DITAMBAHKAN (kumulatif) — bukan ditimpa.
 */
export async function saveMemberViolation(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = mvSchema.parse({
    member_id: formData.get("member_id"),
    division_id: formData.get("division_id"),
    category_division_id: formData.get("category_division_id"),
    count: formData.get("count"),
    month: formData.get("month"),
    year: formData.get("year"),
  });

  const { data: existing } = await supabase
    .from("member_violations")
    .select("id, count")
    .eq("member_id", parsed.member_id)
    .eq("category_division_id", parsed.category_division_id)
    .eq("month", parsed.month)
    .eq("year", parsed.year)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("member_violations")
      .update({ count: existing.count + parsed.count, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
  } else {
    await supabase.from("member_violations").insert({
      member_id: parsed.member_id,
      division_id: parsed.division_id,
      category_division_id: parsed.category_division_id,
      count: parsed.count,
      month: parsed.month,
      year: parsed.year,
    });
  }

  await refreshAndPush(parsed.division_id, parsed.month, parsed.year);
}

export async function deleteMemberViolation(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  const { data: before } = await supabase
    .from("member_violations")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase.from("member_violations").delete().eq("id", id);

  if (before) {
    await refreshAndPush(before.division_id, before.month, before.year);
  } else {
    refresh();
  }
}

// ------------------------------------------------- Salin ke bulan berikutnya

/**
 * Salin data SATU divisi ke bulan berikutnya: anggota aktif, program kerja
 * yang belum selesai, dan seluruh inventaris. Data yang sudah ada di bulan
 * tujuan dilewati, jadi aman ditekan berulang kali.
 */
export async function copyDivisionToNextPeriod(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const divisionId = formData.get("division_id") as string;
  const month = Number(formData.get("month"));
  const year = Number(formData.get("year"));
  const toMonth = month === 12 ? 1 : month + 1;
  const toYear = month === 12 ? year + 1 : year;

  const [
    { data: members },
    { data: existingMembers },
    { data: programs },
    { data: existingPrograms },
    { data: items },
    { data: existingItems },
  ] = await Promise.all([
    supabase
      .from("division_members")
      .select("*")
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year)
      .eq("is_active", true),
    supabase
      .from("division_members")
      .select("name")
      .eq("division_id", divisionId)
      .eq("month", toMonth)
      .eq("year", toYear),
    supabase
      .from("work_programs")
      .select("*")
      .is("deleted_at", null)
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year)
      .not("status", "in", "(done,cancelled)"),
    supabase
      .from("work_programs")
      .select("title")
      .is("deleted_at", null)
      .eq("division_id", divisionId)
      .eq("month", toMonth)
      .eq("year", toYear),
    supabase
      .from("inventory_items")
      .select("*")
      .is("deleted_at", null)
      .eq("division_id", divisionId)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("inventory_items")
      .select("name")
      .is("deleted_at", null)
      .eq("division_id", divisionId)
      .eq("month", toMonth)
      .eq("year", toYear),
  ]);

  const memberTaken = new Set(
    ((existingMembers ?? []) as { name: string }[]).map((e) => e.name.toLowerCase())
  );
  const programTaken = new Set(
    ((existingPrograms ?? []) as { title: string }[]).map((e) => e.title.toLowerCase())
  );
  const itemTaken = new Set(
    ((existingItems ?? []) as { name: string }[]).map((e) => e.name.toLowerCase())
  );

  const newMembers = ((members ?? []) as {
    name: string;
    role_in_division: string;
    joined_month: number;
    joined_year: number;
  }[])
    .filter((m) => !memberTaken.has(m.name.toLowerCase()))
    .map((m) => ({
      division_id: divisionId,
      name: m.name,
      role_in_division: m.role_in_division,
      joined_month: m.joined_month,
      joined_year: m.joined_year,
      month: toMonth,
      year: toYear,
      is_active: true,
    }));

  const newPrograms = ((programs ?? []) as {
    title: string;
    target: string | null;
    pic: string | null;
    status: string;
    progress: number;
  }[])
    .filter((p) => !programTaken.has(p.title.toLowerCase()))
    .map((p) => ({
      division_id: divisionId,
      title: p.title,
      target: p.target,
      pic: p.pic,
      status: p.status,
      progress: p.progress,
      month: toMonth,
      year: toYear,
    }));

  const newItems = ((items ?? []) as {
    name: string;
    condition: string;
    quantity: number;
    location: string | null;
    pic: string | null;
  }[])
    .filter((i) => !itemTaken.has(i.name.toLowerCase()))
    .map((i) => ({
      division_id: divisionId,
      name: i.name,
      condition: i.condition,
      quantity: i.quantity,
      location: i.location,
      pic: i.pic,
      month: toMonth,
      year: toYear,
    }));

  if (newMembers.length > 0) await supabase.from("division_members").insert(newMembers);
  if (newPrograms.length > 0) await supabase.from("work_programs").insert(newPrograms);
  if (newItems.length > 0) await supabase.from("inventory_items").insert(newItems);

  refresh();
  // Hanya periode TUJUAN yang berubah; periode sumber tidak disentuh.
  await pushSheetsBatch([{ divisionId, month: toMonth, year: toYear }]);
}
