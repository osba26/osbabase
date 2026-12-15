import { getPeriod } from "@/lib/period";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth";
import { formatRupiah, monthName, MONTH_SHORT } from "@/lib/utils";
import { MonthPicker } from "@/components/month-picker";
import { StatCard } from "@/components/stat-card";
import { ViolationTrendChart } from "@/components/violation-trend-chart";
import { FinanceChart } from "@/components/finance-chart";
import { ViolationPieChart } from "@/components/violation-pie-chart";
import { ActivityTimeline } from "@/components/activity-timeline";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AuditLog } from "@/types/database";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { bulan?: string; tahun?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const firstName = (profile.full_name || "").trim().split(/\s+/)[0] || "Pengurus";

  const { month, year } = getPeriod(searchParams);

  const [
    { count: santriCount },
    { count: memberCount },
    { data: classViolations },
    { data: yearViolations },
    { data: financeBalance },
    { data: yearFinance },
    { count: programActive },
    { count: inventoryCount },
    { data: divisions },
    { data: auditLogs },
  ] = await Promise.all([
    supabase.from("santri").select("*", { count: "exact", head: true }).is("deleted_at", null),
    supabase
      .from("division_members")
      .select("*", { count: "exact", head: true })
      .eq("month", month)
      .eq("year", year)
      .eq("is_active", true),
    supabase
      .from("class_violations")
      .select("*, divisions(name)")
      .eq("month", month)
      .eq("year", year),
    supabase.from("class_violations").select("month, count").eq("year", year),
    supabase.from("finance_balance").select("*").single(),
    supabase
      .from("finance_transactions")
      .select("type, amount, month")
      .is("deleted_at", null)
      .eq("year", year),
    supabase
      .from("work_programs")
      .select("*", { count: "exact", head: true })
      .is("deleted_at", null)
      .eq("month", month)
      .eq("year", year)
      .eq("status", "in_progress"),
    supabase
      .from("inventory_items")
      .select("*", { count: "exact", head: true })
      .is("deleted_at", null)
      .eq("month", month)
      .eq("year", year),
    supabase.from("divisions").select("*").order("name"),
    // Baris "system" adalah catatan health-check harian dari cron; tanpa filter ini
    // seluruh daftar terisi "Mengubah data system" dan aktivitas asli tertutup.
    supabase
      .from("audit_logs")
      .select("*")
      .neq("table_name", "system")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const cvList = (classViolations ?? []) as {
    class: string;
    division_id: string;
    count: number;
    divisions: { name: string } | null;
  }[];
  const yearCv = (yearViolations ?? []) as { month: number; count: number }[];
  const finYear = (yearFinance ?? []) as { type: string; amount: number; month: number }[];
  const divList = (divisions ?? []) as { id: string; name: string }[];
  const bal = financeBalance as
    | { total_income: number; total_expense: number; balance: number }
    | null;

  const totalViolations = cvList.reduce((s, c) => s + c.count, 0);

  // Tren pelanggaran per bulan (tahun berjalan)
  const trendMap = new Map<number, number>();
  for (let m = 1; m <= 12; m++) trendMap.set(m, 0);
  yearCv.forEach((c) => trendMap.set(c.month, (trendMap.get(c.month) ?? 0) + c.count));
  const trendData = Array.from(trendMap.entries()).map(([m, count]) => ({
    month: MONTH_SHORT[m - 1],
    count,
  }));

  // Keuangan per bulan
  const finMap = new Map<number, { income: number; expense: number }>();
  for (let m = 1; m <= 12; m++) finMap.set(m, { income: 0, expense: 0 });
  finYear.forEach((f) => {
    const e = finMap.get(f.month);
    if (e) {
      if (f.type === "income") e.income += Number(f.amount);
      else e.expense += Number(f.amount);
    }
  });
  const financeMonthly = Array.from(finMap.entries()).map(([m, v]) => ({
    month: MONTH_SHORT[m - 1],
    income: v.income,
    expense: v.expense,
  }));

  // Pelanggaran per divisi (pie)
  const divMap = new Map<string, number>();
  cvList.forEach((c) => {
    const name = c.divisions?.name ?? "Tanpa Divisi";
    divMap.set(name, (divMap.get(name) ?? 0) + c.count);
  });
  const pieData = Array.from(divMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // Total pelanggaran per divisi (tanpa membandingkan ke batas — batas hanya
  // dipakai di halaman Batas Pelanggaran, bukan standar global di dashboard).
  const perDivisi = divList
    .map((d) => ({
      name: d.name,
      total: cvList
        .filter((c) => c.division_id === d.id)
        .reduce((s, c) => s + c.count, 0),
    }))
    .filter((d) => d.total > 0)
    .sort((a, b) => b.total - a.total);

  // Kelas dengan pelanggaran terbanyak
  const classMap = new Map<string, number>();
  cvList.forEach((c) => classMap.set(c.class, (classMap.get(c.class) ?? 0) + c.count));
  const topClasses = Array.from(classMap.entries())
    .map(([kelas, total]) => ({ kelas, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">
            Selamat datang, <span className="text-muted-foreground">{firstName}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ringkasan organisasi periode {monthName(month)} {year}
          </p>
        </div>
        <MonthPicker month={month} year={year} />
      </div>

      {/* 6 kolom baru di layar sangat lebar: pada 6 kolom sempit, angka
          rupiah (mis. "Rp 12.345.678") tidak muat di dalam kartu. */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard title="Total Santri" value={santriCount ?? 0} />
        <StatCard title="Anggota OSBA" value={memberCount ?? 0} />
        <StatCard
          title="Pelanggaran"
          value={totalViolations}
          hint={perDivisi.length > 0 ? `dari ${perDivisi.length} divisi` : undefined}
        />
        <StatCard
          title="Saldo Kas"
          value={formatRupiah(bal?.balance ?? 0)}
          trend={(bal?.balance ?? 0) >= 0 ? "down" : "up"}
          hint={(bal?.balance ?? 0) >= 0 ? "Positif" : "Defisit"}
        />
        <StatCard title="Program Berjalan" value={programActive ?? 0} />
        <StatCard title="Inventaris" value={inventoryCount ?? 0} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <ViolationTrendChart data={trendData} />
        <FinanceChart data={financeMonthly} />
        <div className="min-w-0 lg:col-span-2 2xl:col-span-1">
          <ViolationPieChart data={pieData} />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-4">
          {/* Pelanggaran terbanyak per divisi. Catatan: batas pelanggaran
              (violation_limits) TIDAK dipakai di sini — batas hanya berlaku di
              halaman Batas Pelanggaran, bukan sebagai standar global. */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Pelanggaran per Divisi</CardTitle>
            </CardHeader>
            <CardContent>
              {perDivisi.length === 0 ? (
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  Belum ada pelanggaran pada periode ini
                </p>
              ) : (
                <div className="space-y-2.5">
                  {perDivisi.map((d, i) => {
                    const max = perDivisi[0]?.total || 1;
                    return (
                      <div key={i} className="min-w-0">
                        <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
                          <span className="truncate font-medium" title={d.name}>
                            {d.name}
                          </span>
                          <span className="tabular shrink-0 font-semibold">{d.total}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.max(4, (d.total / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Kelas dengan Pelanggaran Terbanyak
              </CardTitle>
            </CardHeader>
            <CardContent>
              {topClasses.length === 0 ? (
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  Belum ada pelanggaran pada periode ini
                </p>
              ) : (
                <div className="space-y-2">
                  {topClasses.map((c, i) => (
                    <div
                      key={i}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-muted/70 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={
                            i === 0
                              ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
                              : "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card text-xs font-bold text-muted-foreground"
                          }
                        >
                          {i + 1}
                        </span>
                        <span className="truncate text-sm font-medium">Kelas {c.kelas}</span>
                      </div>
                      <span className="tabular shrink-0 text-sm font-semibold">{c.total}×</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <ActivityTimeline logs={(auditLogs ?? []) as AuditLog[]} />
      </div>
    </div>
  );
}
