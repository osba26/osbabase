import { createAdminClient } from "@/lib/supabase/admin";

export interface HealthCheckResult {
  name: string;
  status: "ok" | "warning" | "error";
  message: string;
}

/** Jalankan semua pemeriksaan kesehatan sistem. Dipakai halaman Health Check & cron harian. */
export async function runHealthChecks(): Promise<HealthCheckResult[]> {
  const supabase = createAdminClient();
  const checks: HealthCheckResult[] = [];

  const { error: dbError } = await supabase.from("divisions").select("id").limit(1);
  checks.push({
    name: "Koneksi Database",
    status: dbError ? "error" : "ok",
    message: dbError ? `Error: ${dbError.message}` : "Terhubung dengan baik",
  });

  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const { count: memberCount } = await supabase
    .from("division_members")
    .select("*", { count: "exact", head: true })
    .eq("month", curMonth)
    .eq("year", curYear)
    .eq("is_active", true);
  checks.push({
    name: "Anggota Bulan Ini",
    status: (memberCount ?? 0) === 0 ? "warning" : "ok",
    message:
      (memberCount ?? 0) === 0
        ? "Belum ada anggota divisi untuk bulan ini"
        : `${memberCount} anggota aktif bulan ini`,
  });

  const { count: pendingCount } = await supabase
    .from("work_programs")
    .select("*", { count: "exact", head: true })
    .is("deleted_at", null)
    .eq("month", curMonth)
    .eq("year", curYear)
    .in("status", ["planned", "in_progress"]);
  checks.push({
    name: "Program Belum Selesai",
    status: (pendingCount ?? 0) > 10 ? "warning" : "ok",
    message:
      (pendingCount ?? 0) === 0
        ? "Semua program bulan ini sudah selesai"
        : `${pendingCount} program masih berjalan/direncanakan`,
  });

  const { data: latestLog } = await supabase
    .from("audit_logs")
    .select("created_at")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  const lastActivity = latestLog ? new Date(latestLog.created_at) : null;
  const daysSinceActivity = lastActivity
    ? Math.floor((Date.now() - lastActivity.getTime()) / (1000 * 60 * 60 * 24))
    : null;
  checks.push({
    name: "Kesegaran Data",
    status: daysSinceActivity === null ? "warning" : daysSinceActivity > 7 ? "warning" : "ok",
    message:
      daysSinceActivity === null
        ? "Belum ada aktivitas tercatat"
        : daysSinceActivity === 0
          ? "Data diperbarui hari ini"
          : `Terakhir diperbarui ${daysSinceActivity} hari lalu`,
  });

  const { count: totalTransactions } = await supabase
    .from("finance_transactions")
    .select("*", { count: "exact", head: true })
    .is("deleted_at", null);
  const { count: totalViolations } = await supabase
    .from("class_violations")
    .select("*", { count: "exact", head: true });
  const { count: totalSantri } = await supabase
    .from("santri")
    .select("*", { count: "exact", head: true })
    .is("deleted_at", null);
  checks.push({
    name: "Volume Data",
    status: "ok",
    message: `${totalSantri ?? 0} santri, ${totalTransactions ?? 0} transaksi, ${totalViolations ?? 0} entri pelanggaran`,
  });

  const { count: limitCount } = await supabase
    .from("violation_limits")
    .select("*", { count: "exact", head: true });
  const { count: divCount } = await supabase
    .from("divisions")
    .select("*", { count: "exact", head: true });
  checks.push({
    name: "Batas Pelanggaran",
    status: (limitCount ?? 0) < (divCount ?? 0) ? "warning" : "ok",
    message:
      (limitCount ?? 0) < (divCount ?? 0)
        ? `${(divCount ?? 0) - (limitCount ?? 0)} divisi belum punya batas`
        : `Semua ${divCount} divisi sudah punya batas`,
  });

  const { count: damagedCount } = await supabase
    .from("inventory_items")
    .select("*", { count: "exact", head: true })
    .is("deleted_at", null)
    .neq("condition", "baik");
  checks.push({
    name: "Kondisi Inventaris",
    status: (damagedCount ?? 0) > 3 ? "warning" : "ok",
    message:
      (damagedCount ?? 0) === 0
        ? "Semua inventaris dalam kondisi baik"
        : `${damagedCount} item tidak dalam kondisi baik`,
  });

  return checks;
}

/** Catat ringkasan hasil health check ke audit_logs (dipanggil oleh cron harian). */
export async function logHealthCheckRun(results: HealthCheckResult[]) {
  const supabase = createAdminClient();
  const summary = {
    ok: results.filter((r) => r.status === "ok").length,
    warning: results.filter((r) => r.status === "warning").length,
    error: results.filter((r) => r.status === "error").length,
    checks: results,
  };

  await supabase.from("audit_logs").insert({
    actor: null,
    table_name: "system",
    action: "HEALTH_CHECK",
    row_id: null,
    changes: summary,
  });
}
