"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { CLASSES } from "@/types/database";
import { pushSheets } from "@/lib/sheets/push";
import { currentPeriod } from "@/lib/utils";
import { z } from "zod";

const santriSchema = z.object({
  full_name: z.string().min(1, "Nama wajib diisi"),
  class: z.enum(CLASSES),
});

export async function createSantri(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = santriSchema.parse({
    full_name: formData.get("full_name"),
    class: formData.get("class"),
  });

  await supabase.from("santri").insert({
    full_name: parsed.full_name,
    class: parsed.class,
  });

  revalidatePath("/santri");
  revalidatePath("/dashboard");
  // Tabel santri tidak berperiode; workbook "Umum" selalu dibaca untuk
  // bulan berjalan, jadi itulah periode yang didorong.
  await pushSheets({ divisionId: null, ...currentPeriod() });
}

/**
 * Input massal: satu baris satu santri, format "Nama" atau "Nama, Kelas".
 * Baris tanpa kelas eksplisit memakai kelas default yang dipilih.
 */
export async function createSantriBulk(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const raw = (formData.get("bulk") as string) ?? "";
  const defaultClass = formData.get("default_class") as string;

  const rows = raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [namePart, classPart] = line.split(",").map((s) => s.trim());
      const kelas = classPart && (CLASSES as readonly string[]).includes(classPart)
        ? classPart
        : defaultClass;
      return { full_name: namePart, class: kelas };
    })
    .filter((r) => r.full_name && (CLASSES as readonly string[]).includes(r.class));

  if (rows.length > 0) {
    await supabase.from("santri").insert(rows);
  }

  revalidatePath("/santri");
  revalidatePath("/dashboard");
  // Tabel santri tidak berperiode; workbook "Umum" selalu dibaca untuk
  // bulan berjalan, jadi itulah periode yang didorong.
  await pushSheets({ divisionId: null, ...currentPeriod() });
}

export async function updateSantri(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const parsed = santriSchema.parse({
    full_name: formData.get("full_name"),
    class: formData.get("class"),
  });

  await supabase
    .from("santri")
    .update({ full_name: parsed.full_name, class: parsed.class })
    .eq("id", id);

  revalidatePath("/santri");
  revalidatePath("/dashboard");
  // Tabel santri tidak berperiode; workbook "Umum" selalu dibaca untuk
  // bulan berjalan, jadi itulah periode yang didorong.
  await pushSheets({ divisionId: null, ...currentPeriod() });
}

export async function softDeleteSantri(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  await supabase
    .from("santri")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  revalidatePath("/santri");
  revalidatePath("/dashboard");
  // Tabel santri tidak berperiode; workbook "Umum" selalu dibaca untuk
  // bulan berjalan, jadi itulah periode yang didorong.
  await pushSheets({ divisionId: null, ...currentPeriod() });
}
