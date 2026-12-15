import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Tabel yang ikut dicadangkan. Disusun berurutan induk → anak supaya kalau
 * suatu saat dipulihkan manual, foreign key-nya tidak melanggar urutan.
 *
 * `spreadsheet_config` sengaja TIDAK diikutkan: isinya sync_token rahasia
 * yang dipakai Apps Script untuk menarik data tanpa login. Menaruhnya di
 * file yang diunduh ke komputer sama saja membocorkan kunci akses.
 */
const BACKUP_TABLES = [
  "divisions",
  "users",
  "santri",
  "division_members",
  "member_performance",
  "member_violations",
  "class_violations",
  "violation_limits",
  "division_rule_weeks",
  "work_programs",
  "program_notes",
  "program_progress_history",
  "inventory_items",
  "finance_transactions",
  "monthly_archives",
  "app_texts",
  "audit_logs",
] as const;

/**
 * Kolom pengurut saat mengambil data bertahap.
 *
 * Tanpa ORDER BY, PostgreSQL tidak menjamin urutan baris konsisten antar
 * permintaan, sehingga pada tabel di atas 1000 baris (audit_logs pasti
 * ke sana) ada baris yang bisa terlewat atau terambil dua kali. Hampir
 * semua tabel berkunci `id`; app_texts memakai `key`.
 */
function orderColumn(table: string): string {
  return table === "app_texts" ? "key" : "id";
}

/**
 * Unduh cadangan seluruh isi database sebagai satu file JSON.
 * Khusus super_admin — isinya mencakup seluruh data organisasi.
 */
export async function GET() {
  const authClient = await createClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  // Cek role lewat admin client (tabel users dijaga RLS).
  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "super_admin") {
    return NextResponse.json(
      { error: "Hanya Super Admin yang boleh mengunduh backup" },
      { status: 403 }
    );
  }

  const tables: Record<string, unknown[]> = {};
  const failed: { table: string; message: string }[] = [];

  for (const table of BACKUP_TABLES) {
    // Ambil bertahap: Supabase membatasi 1000 baris per permintaan,
    // sedangkan audit_logs bisa jauh lebih banyak dari itu.
    const rows: unknown[] = [];
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .order(orderColumn(table), { ascending: true })
        .range(from, from + PAGE - 1);

      if (error) {
        failed.push({ table, message: error.message });
        break;
      }
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE) break;
    }
    tables[table] = rows;
  }

  const payload = {
    _meta: {
      app: "OSBABASE",
      generated_at: new Date().toISOString(),
      generated_by: user.email ?? user.id,
      note:
        "Cadangan seluruh data. spreadsheet_config sengaja tidak disertakan karena berisi token rahasia.",
      row_counts: Object.fromEntries(
        Object.entries(tables).map(([t, r]) => [t, r.length])
      ),
      failed_tables: failed,
    },
    tables,
  };

  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="OSBABASE-backup-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
