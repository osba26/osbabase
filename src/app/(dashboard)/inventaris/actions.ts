"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { pushSheets, pushSheetsBatch } from "@/lib/sheets/push";

const itemSchema = z.object({
  name: z.string().min(1, "Nama barang wajib diisi"),
  division_id: z.string().optional(),
  quantity: z.coerce.number().int().min(0),
  condition: z.string().min(1),
  location: z.string().optional(),
  pic: z.string().optional(),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export async function createItem(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = itemSchema.parse({
    name: formData.get("name"),
    division_id: formData.get("division_id") || undefined,
    quantity: formData.get("quantity"),
    condition: formData.get("condition"),
    location: formData.get("location") || undefined,
    pic: formData.get("pic") || undefined,
    month: formData.get("month"),
    year: formData.get("year"),
  });

  await supabase.from("inventory_items").insert({
    name: parsed.name,
    division_id: parsed.division_id ?? null,
    quantity: parsed.quantity,
    condition: parsed.condition,
    location: parsed.location ?? null,
    pic: parsed.pic ?? null,
    month: parsed.month,
    year: parsed.year,
  });

  revalidatePath("/inventaris");
  revalidatePath("/dashboard");
  revalidatePath("/divisi", "layout");
  // Barang tanpa divisi tidak muncul di workbook mana pun (tiap workbook
  // difilter per divisi), jadi tidak ada yang perlu didorong.
  if (parsed.division_id) {
    await pushSheets({
      divisionId: parsed.division_id,
      month: parsed.month,
      year: parsed.year,
    });
  }
}

export async function updateItem(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const parsed = itemSchema.parse({
    name: formData.get("name"),
    division_id: formData.get("division_id") || undefined,
    quantity: formData.get("quantity"),
    condition: formData.get("condition"),
    location: formData.get("location") || undefined,
    pic: formData.get("pic") || undefined,
    month: formData.get("month"),
    year: formData.get("year"),
  });

  // Divisi/periode lama dibaca sebelum update: barang yang dipindah harus
  // hilang dari workbook asalnya, bukan hanya muncul di tujuan.
  const { data: before } = await supabase
    .from("inventory_items")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase
    .from("inventory_items")
    .update({
      name: parsed.name,
      division_id: parsed.division_id ?? null,
      quantity: parsed.quantity,
      condition: parsed.condition,
      location: parsed.location ?? null,
      pic: parsed.pic ?? null,
      month: parsed.month,
      year: parsed.year,
    })
    .eq("id", id);

  revalidatePath("/inventaris");
  revalidatePath("/dashboard");
  revalidatePath("/divisi", "layout");
  // Barang tanpa divisi tidak muncul di workbook mana pun (tiap workbook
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

export async function softDeleteItem(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  // Divisi & periode dibaca sebelum ditandai hapus — keduanya menentukan
  // workbook mana yang harus disegarkan.
  const { data: before } = await supabase
    .from("inventory_items")
    .select("division_id, month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase
    .from("inventory_items")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  revalidatePath("/inventaris");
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

/** Salin inventaris ke bulan berikutnya agar tetap terbaca saat pindah bulan. */
export async function copyItemsToNextPeriod(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const month = Number(formData.get("month"));
  const year = Number(formData.get("year"));
  const toMonth = month === 12 ? 1 : month + 1;
  const toYear = month === 12 ? year + 1 : year;

  const [{ data: source }, { data: existing }] = await Promise.all([
    supabase
      .from("inventory_items")
      .select("*")
      .is("deleted_at", null)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("inventory_items")
      .select("name, division_id")
      .is("deleted_at", null)
      .eq("month", toMonth)
      .eq("year", toYear),
  ]);

  const already = new Set(
    ((existing ?? []) as { name: string; division_id: string | null }[]).map(
      (e) => `${e.division_id ?? ""}|${e.name}`
    )
  );

  const rows = ((source ?? []) as {
    division_id: string | null;
    name: string;
    condition: string;
    quantity: number;
    location: string | null;
    pic: string | null;
  }[]).filter((r) => !already.has(`${r.division_id ?? ""}|${r.name}`));

  if (rows.length > 0) {
    await supabase.from("inventory_items").insert(
      rows.map((r) => ({
        division_id: r.division_id,
        name: r.name,
        condition: r.condition,
        quantity: r.quantity,
        location: r.location,
        pic: r.pic,
        month: toMonth,
        year: toYear,
      }))
    );
  }

  revalidatePath("/inventaris");
  // Satu tekan bisa menyalin barang milik banyak divisi sekaligus.
  await pushSheetsBatch(
    rows
      .filter((r) => r.division_id)
      .map((r) => ({ divisionId: r.division_id, month: toMonth, year: toYear }))
  );
}
