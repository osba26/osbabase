"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteFinance } from "@/lib/auth";
import { pushSheets, pushSheetsBatch } from "@/lib/sheets/push";
import { currentPeriod } from "@/lib/utils";
import { z } from "zod";

const transactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.coerce.number().positive(),
  category: z.string().min(1),
  occurred_on: z.string(),
  description: z.string().optional(),
});

export async function createTransaction(formData: FormData) {
  const profile = await requireUser();
  if (!canWriteFinance(profile.role)) return;
  const supabase = createAdminClient();

  const parsed = transactionSchema.parse({
    type: formData.get("type"),
    amount: formData.get("amount"),
    category: formData.get("category"),
    occurred_on: formData.get("occurred_on"),
    description: formData.get("description") || undefined,
  });

  // month/year diturunkan dari tanggal transaksi agar filter periode konsisten
  const d = new Date(parsed.occurred_on);

  await supabase.from("finance_transactions").insert({
    ...parsed,
    description: parsed.description ?? null,
    month: d.getMonth() + 1,
    year: d.getFullYear(),
    created_by: profile.id,
  });

  revalidatePath("/keuangan");
  revalidatePath("/dashboard");
  await pushSheets({ divisionId: null, month: d.getMonth() + 1, year: d.getFullYear() });
}

export async function updateTransaction(formData: FormData) {
  const profile = await requireUser();
  if (!canWriteFinance(profile.role)) return;
  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const parsed = transactionSchema.parse({
    type: formData.get("type"),
    amount: formData.get("amount"),
    category: formData.get("category"),
    occurred_on: formData.get("occurred_on"),
    description: formData.get("description") || undefined,
  });

  const d = new Date(parsed.occurred_on);

  // Periode lama dibaca sebelum update: kalau tanggalnya dipindah ke bulan
  // lain, tab bulan ASAL juga harus didorong supaya baris ini hilang dari
  // sana — bukan hanya bulan tujuan yang diisi.
  const { data: before } = await supabase
    .from("finance_transactions")
    .select("month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase
    .from("finance_transactions")
    .update({
      ...parsed,
      description: parsed.description ?? null,
      month: d.getMonth() + 1,
      year: d.getFullYear(),
    })
    .eq("id", id);

  revalidatePath("/keuangan");
  revalidatePath("/dashboard");
  await pushSheetsBatch([
    { divisionId: null, month: d.getMonth() + 1, year: d.getFullYear() },
    ...(before ? [{ divisionId: null, month: before.month, year: before.year }] : []),
  ]);

  // Tutup formulir edit (?edit=…) dan tampilkan bulan tujuan transaksi.
  redirect(`/keuangan?bulan=${d.getMonth() + 1}&tahun=${d.getFullYear()}`);
}

export async function softDeleteTransaction(formData: FormData) {
  const profile = await requireUser();
  if (!canWriteFinance(profile.role)) return;
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  // Periode dibaca sebelum dihapus: sesudahnya baris ini tidak terbaca lagi,
  // padahal periodenya yang menentukan tab mana di sheet harus disegarkan.
  const { data: before } = await supabase
    .from("finance_transactions")
    .select("month, year")
    .eq("id", id)
    .maybeSingle();

  await supabase
    .from("finance_transactions")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  revalidatePath("/keuangan");
  revalidatePath("/dashboard");
  await pushSheets({
    divisionId: null,
    month: before?.month ?? currentPeriod().month,
    year: before?.year ?? currentPeriod().year,
  });
}
