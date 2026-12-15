import { getPeriod } from "@/lib/period";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth";
import { monthName, MONTH_SHORT, periodOrLegacy } from "@/lib/utils";
import { MonthPicker } from "@/components/month-picker";
import { GenericPieChart } from "@/components/generic-pie-chart";
import { GenericBarChart } from "@/components/generic-bar-chart";
import { FinanceChart } from "@/components/finance-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CLASSES } from "@/types/database";

const statusLabels: Record<string, string> = {
  planned: "Direncanakan",
  in_progress: "Berjalan",
  done: "Selesai",
  cancelled: "Dibatalkan",
};

export default async function StatistikPage({
  searchParams,
}: {
  searchParams: { bulan?: string; tahun?: string };
}) {
  await requireUser();
  const supabase = createAdminClient();
  const { month, year } = getPeriod(searchParams);

  const [
    { data: classViolations },
    { data: programs },
    { data: performances },
    { data: divisions },
    { data: yearFinance },
    { data: members },
  ] = await Promise.all([
    supabase
      .from("class_violations")
      .select("*, divisions(name)")
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("work_programs")
      .select("status")
      .is("deleted_at", null)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("member_performance")
      .select("performance_pct, division_id, divisions(name)")
      .eq("month", month)
      .eq("year", year),
    supabase.from("divisions").select("*").order("name"),
    supabase
      .from("finance_transactions")
      .select("type, amount, month")
      .is("deleted_at", null)
      .eq("year", year),
    // Rekap anggota lintas divisi (menggantikan halaman Anggota Divisi lama)
    supabase
      .from("division_members")
      .select("name, role_in_division, is_active, division_id, divisions(name, color, slug)")
      .or(periodOrLegacy(month, year))
      .order("name"),
  ]);

  const cvList = (classViolations ?? []) as {
    class: string;
    count: number;
    divisions: { name: string } | null;
  }[];
  const progList = (programs ?? []) as { status: string }[];
  const perfList = (performances ?? []) as unknown as {
    performance_pct: number;
    division_id: string;
    divisions: { name: string } | null;
  }[];
  const finYear = (yearFinance ?? []) as { type: string; amount: number; month: number }[];
  const memberList = (members ?? []) as unknown as {
    name: string;
    role_in_division: string;
    is_active: boolean;
    division_id: string;
    divisions: { name: string; color: string; slug: string } | null;
  }[];

  // Pelanggaran per divisi
  const divMap = new Map<string, number>();
  cvList.forEach((c) => {
    const name = c.divisions?.name ?? "Tanpa Divisi";
    divMap.set(name, (divMap.get(name) ?? 0) + c.count);
  });
  const pieDivisi = Array.from(divMap.entries()).map(([name, value]) => ({ name, value }));

  // Status program
  const statusMap = new Map<string, number>();
  progList.forEach((p) => statusMap.set(p.status, (statusMap.get(p.status) ?? 0) + 1));
  const pieProgram = Array.from(statusMap.entries()).map(([status, value]) => ({
    name: statusLabels[status] ?? status,
    value,
  }));

  // Pelanggaran per kelas
  const classMap = new Map<string, number>();
  cvList.forEach((c) => classMap.set(c.class, (classMap.get(c.class) ?? 0) + c.count));
  const barKelas = CLASSES.map((c) => ({ name: c, value: classMap.get(c) ?? 0 }));

  // Kinerja rata-rata per divisi
  const perfMap = new Map<string, { total: number; count: number }>();
  perfList.forEach((p) => {
    const name = p.divisions?.name ?? "Tanpa Divisi";
    const e = perfMap.get(name) ?? { total: 0, count: 0 };
    e.total += p.performance_pct;
    e.count++;
    perfMap.set(name, e);
  });
  const barKinerja = Array.from(perfMap.entries()).map(([name, v]) => ({
    name: name.replace(/^Divisi\s+/i, ""),
    value: Math.round((v.total / v.count) * 10) / 10,
  }));

  // Keuangan per bulan (tahun berjalan)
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

  // Rekap anggota per divisi — dikelompokkan supaya bisa dilihat sekaligus
  // tanpa membuka tiap halaman divisi satu per satu.
  const roleLabels: Record<string, string> = {
    ketua: "Ketua",
    wakil: "Wakil",
    sekretaris: "Sekretaris",
    bendahara: "Bendahara",
    anggota: "Anggota",
  };
  const roleOrder = ["ketua", "wakil", "sekretaris", "bendahara", "anggota"];
  const membersByDiv = new Map<
    string,
    { name: string; color: string; slug: string; members: typeof memberList }
  >();
  memberList.forEach((m) => {
    const key = m.divisions?.name ?? "Tanpa Divisi";
    const e =
      membersByDiv.get(key) ??
      {
        name: key,
        color: m.divisions?.color ?? "#64748b",
        slug: m.divisions?.slug ?? "",
        members: [] as typeof memberList,
      };
    e.members.push(m);
    membersByDiv.set(key, e);
  });
  const divisionMemberGroups = Array.from(membersByDiv.values())
    .map((g) => ({
      ...g,
      members: g.members.sort(
        (a, b) =>
          roleOrder.indexOf(a.role_in_division) - roleOrder.indexOf(b.role_in_division) ||
          a.name.localeCompare(b.name)
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const totalActive = memberList.filter((m) => m.is_active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Statistik</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            {monthName(month)} {year}
          </p>
        </div>
        <MonthPicker month={month} year={year} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <GenericPieChart title="Pelanggaran per Divisi" data={pieDivisi} />
        <GenericPieChart
          title="Status Program"
          data={pieProgram}
          colors={["#3182ce", "#d69e2e", "#0d8a5f", "#718096"]}
        />
      </div>

      <GenericBarChart title="Pelanggaran per Kelas" data={barKelas} color="#e53e3e" />

      <div className="grid gap-4 md:grid-cols-2">
        <FinanceChart data={financeMonthly} />
        <GenericBarChart
          title="Rata-rata Kinerja per Divisi (%)"
          data={barKinerja}
          color="#0d8a5f"
          emptyText="Belum ada penilaian kinerja"
        />
      </div>

      {/* Rekap anggota semua divisi — menggantikan halaman Anggota Divisi lama.
          Untuk mengubah data, buka halaman divisi masing-masing. */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Anggota Semua Divisi</CardTitle>
            <span className="text-xs text-[hsl(var(--muted-foreground))]">
              {totalActive} aktif dari {memberList.length} anggota · {monthName(month)} {year}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          {divisionMemberGroups.length === 0 ? (
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              Belum ada anggota pada periode ini
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {divisionMemberGroups.map((g) => (
                <div
                  key={g.name}
                  className="rounded-md border border-[hsl(var(--border))] p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: g.color }}
                      />
                      {g.slug ? (
                        <Link
                          href={`/divisi/${g.slug}?bulan=${month}&tahun=${year}`}
                          className="-my-1 inline-block py-1 text-sm font-medium hover:underline"
                        >
                          {g.name}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium">{g.name}</span>
                      )}
                    </div>
                    <span className="text-xs text-[hsl(var(--muted-foreground))]">
                      {g.members.length}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {g.members.map((m, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs">
                        <span className={m.is_active ? "" : "text-[hsl(var(--muted-foreground))] line-through"}>
                          {m.name}
                        </span>
                        <span className="shrink-0 text-[hsl(var(--muted-foreground))]">
                          {roleLabels[m.role_in_division] ?? m.role_in_division}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {pieDivisi.length === 0 && barKelas.every((b) => b.value === 0) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Info</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              Belum ada data pelanggaran pada periode {monthName(month)} {year}.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
