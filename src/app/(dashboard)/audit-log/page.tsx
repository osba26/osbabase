import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import type { AuditLog } from "@/types/database";

// Tabel yang dicatat trigger audit (supabase/migrations/0001_init.sql).
const tableLabels: Record<string, string> = {
  santri: "Santri",
  division_members: "Anggota Divisi",
  member_performance: "Kinerja Anggota",
  class_violations: "Pelanggaran Kelas",
  work_programs: "Program Kerja",
  inventory_items: "Inventaris",
  finance_transactions: "Keuangan",
  system: "Sistem",
};

const actionConfig: Record<string, { label: string; className: string }> = {
  INSERT: { label: "Tambah", className: "bg-green-100 text-green-700" },
  UPDATE: { label: "Ubah", className: "bg-blue-100 text-blue-700" },
  DELETE: { label: "Hapus", className: "bg-red-100 text-red-700" },
  HEALTH_CHECK: { label: "Cek otomatis", className: "bg-gray-100 text-gray-600" },
};

/**
 * Dulu halaman ini menampilkan 200 baris terakhir apa adanya. Cron health
 * check menulis satu baris "system" setiap hari, sehingga perubahan data asli
 * tenggelam; HEALTH_CHECK juga tampil merah seolah-olah penghapusan. Sekarang
 * bawaannya hanya perubahan data, nama tabel/aksi dibahasakan, dan pelakunya
 * ditampilkan dengan nama.
 */
export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: { semua?: string };
}) {
  await requireRole(["super_admin"]);
  const supabase = createAdminClient();
  const showSystem = searchParams.semua === "1";

  let query = supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (!showSystem) query = query.neq("table_name", "system");

  const [{ data: logs }, { data: users }] = await Promise.all([
    query,
    supabase.from("users").select("id, full_name"),
  ]);

  const nameById = new Map(
    ((users ?? []) as { id: string; full_name: string | null }[]).map((u) => [u.id, u.full_name])
  );
  const rows = (logs ?? []) as AuditLog[];
  // Penulisan data lewat server memakai kunci service role, sehingga trigger
  // audit tidak tahu siapa pelakunya (actor kosong). Kolom "Oleh" hanya
  // ditampilkan bila memang ada pelaku yang tercatat, supaya tidak menyesatkan.
  const hasActor = rows.some((r) => r.actor);

  const tab = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm transition-colors ${
      active
        ? "bg-primary text-primary-foreground"
        : "bg-muted text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Audit Log</h1>
          <p className="text-sm text-muted-foreground">200 catatan terakhir</p>
        </div>
        <div className="flex gap-2">
          <Link href="/audit-log" className={tab(!showSystem)} aria-current={!showSystem ? "page" : undefined}>
            Perubahan data
          </Link>
          <Link href="/audit-log?semua=1" className={tab(showSystem)} aria-current={showSystem ? "page" : undefined}>
            Termasuk cek sistem
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted">
                  <th className="px-4 py-3 text-left font-medium">Waktu</th>
                  {hasActor && <th className="px-4 py-3 text-left font-medium">Oleh</th>}
                  <th className="px-4 py-3 text-left font-medium">Data</th>
                  <th className="px-4 py-3 text-left font-medium">Aksi</th>
                  <th className="px-4 py-3 text-left font-medium">ID Baris</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((log) => {
                  const action = actionConfig[log.action] ?? {
                    label: log.action,
                    className: "bg-gray-100 text-gray-600",
                  };
                  const actor = log.actor ? nameById.get(log.actor) ?? "Pengguna terhapus" : "-";
                  return (
                    <tr key={log.id} className="border-b">
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        {new Date(log.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
                      </td>
                      {hasActor && <td className="px-4 py-3">{actor}</td>}
                      <td className="px-4 py-3">{tableLabels[log.table_name] ?? log.table_name}</td>
                      <td className="px-4 py-3">
                        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${action.className}`}>
                          {action.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {log.row_id ? log.row_id.slice(0, 8) : "-"}
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={hasActor ? 5 : 4} className="px-4 py-8 text-center text-muted-foreground">
                      Belum ada log aktivitas
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
