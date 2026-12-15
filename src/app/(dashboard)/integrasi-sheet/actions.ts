"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { pushSheets } from "@/lib/sheets/push";
import { latestPeriod } from "@/lib/sheets/payload";
import { hashPassword } from "@/lib/sheets/password";
import { currentPeriod } from "@/lib/utils";

function newToken() {
  return randomBytes(24).toString("base64url");
}

/** Kata sandi bersama yang ditanam di kode Apps Script tiap workbook.
 *  Web App Apps Script harus berakses "Anyone" agar bisa dipanggil server,
 *  jadi secret inilah yang memisahkan aplikasi dari penebak URL. */
function newSecret() {
  return randomBytes(24).toString("base64url");
}

const createSchema = z.object({
  name: z.string().min(1, "Nama file wajib diisi"),
  division_id: z.string().optional(),
  spreadsheet_url: z.string().optional(),
});

export async function createWorkbook(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const parsed = createSchema.parse({
    name: formData.get("name"),
    division_id: formData.get("division_id") || undefined,
    spreadsheet_url: formData.get("spreadsheet_url") || undefined,
  });

  await supabase.from("spreadsheet_config").insert({
    name: parsed.name,
    division_id: parsed.division_id ?? null,
    spreadsheet_url: parsed.spreadsheet_url ?? null,
    sync_token: newToken(),
    push_secret: newSecret(),
    is_active: true,
  });

  revalidatePath("/integrasi-sheet");
}

/** Buat 1 config "Umum" + 1 config per divisi sekaligus. */
export async function createAllConfigs() {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const { data: divisions } = await supabase.from("divisions").select("id, name").order("name");
  const { data: existing } = await supabase.from("spreadsheet_config").select("division_id");
  const existingDivIds = new Set((existing ?? []).map((e) => e.division_id));
  const hasUmum = (existing ?? []).some((e) => e.division_id === null);

  const rows: {
    name: string;
    division_id: string | null;
    sync_token: string;
    push_secret: string;
    is_active: boolean;
  }[] = [];

  if (!hasUmum) {
    rows.push({
      name: "Umum (Keuangan + Santri)",
      division_id: null,
      sync_token: newToken(),
      push_secret: newSecret(),
      is_active: true,
    });
  }
  (divisions ?? []).forEach((d) => {
    if (!existingDivIds.has(d.id)) {
      rows.push({
        name: d.name,
        division_id: d.id,
        sync_token: newToken(),
        push_secret: newSecret(),
        is_active: true,
      });
    }
  });

  if (rows.length > 0) {
    await supabase.from("spreadsheet_config").insert(rows);
  }

  revalidatePath("/integrasi-sheet");
}

export async function toggleWorkbook(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;
  const active = formData.get("active") === "true";

  await supabase.from("spreadsheet_config").update({ is_active: !active }).eq("id", id);

  revalidatePath("/integrasi-sheet");
}

export async function regenerateToken(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  await supabase.from("spreadsheet_config").update({ sync_token: newToken() }).eq("id", id);

  revalidatePath("/integrasi-sheet");
}

export async function deleteWorkbook(formData: FormData) {
  await requireRole(["super_admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  await supabase.from("spreadsheet_config").delete().eq("id", id);

  revalidatePath("/integrasi-sheet");
}

/**
 * Simpan URL Web App Apps Script tujuan push. Kosongkan untuk mematikan
 * push instan pada workbook itu (sinkronisasi tarik tetap jalan).
 */
export async function savePushUrl(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const raw = ((formData.get("push_url") as string) ?? "").trim();

  // Hanya URL deployment Apps Script yang diterima: kolom ini dipakai server
  // untuk fetch(), jadi URL sembarang berarti aplikasi bisa disuruh
  // menembak host lain (SSRF).
  if (raw && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(raw)) {
    await supabase
      .from("spreadsheet_config")
      .update({
        last_push_ok: false,
        last_push_at: new Date().toISOString(),
        last_push_error:
          "URL harus berbentuk https://script.google.com/macros/s/.../exec",
      })
      .eq("id", id);
    revalidatePath("/integrasi-sheet");
    return;
  }

  await supabase
    .from("spreadsheet_config")
    .update({
      push_url: raw || null,
      last_push_at: null,
      last_push_ok: null,
      last_push_error: null,
    })
    .eq("id", id);

  revalidatePath("/integrasi-sheet");
}

/** Ganti secret — kode Apps Script harus disalin ulang setelahnya. */
export async function regeneratePushSecret(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  await supabase
    .from("spreadsheet_config")
    .update({ push_secret: newSecret() })
    .eq("id", id);

  revalidatePath("/integrasi-sheet");
}

/** Kirim data sekarang tanpa menunggu CRUD — untuk menguji pemasangan. */
export async function pushNow(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();
  const id = formData.get("id") as string;

  const { data: config } = await supabase
    .from("spreadsheet_config")
    .select("division_id")
    .eq("id", id)
    .maybeSingle();

  if (config) {
    // Bulan terakhir yang berisi data, bukan bulan berjalan: kalau bulan ini
    // belum diisi, "Kirim Sekarang" akan mengosongkan seluruh tab.
    const { month, year } = await latestPeriod(supabase, config.division_id, currentPeriod());
    await pushSheets({ divisionId: config.division_id, month, year });
  }

  revalidatePath("/integrasi-sheet");
}

/**
 * Pasang atau lepas password akses workbook.
 *
 * Mengosongkan kolom = melepas kunci. Menyalakan atau mematikan kunci
 * mengubah nilai `OSBA_KUNCI_AKTIF` di kode Apps Script, jadi kodenya harus
 * disalin ulang — sedangkan MENGGANTI password tidak perlu, karena
 * passwordnya tidak pernah ada di dalam skrip, hanya diverifikasi di server.
 */
export async function saveAccessPassword(formData: FormData) {
  await requireRole(["super_admin", "admin"]);
  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const password = ((formData.get("access_password") as string) ?? "").trim();

  await supabase
    .from("spreadsheet_config")
    .update({ access_password_hash: password ? hashPassword(password) : null })
    .eq("id", id);

  revalidatePath("/integrasi-sheet");
}
