import { createAdminClient } from "@/lib/supabase/admin";
import { CLASSES } from "@/types/database";
import { periodOrLegacy, compareClass } from "@/lib/utils";

export interface ReportData {
  period: { month: number; year: number };
  summary: {
    santriCount: number;
    memberCount: number;
    divisionCount: number;
    programCount: number;
    inventoryCount: number;
    violationTotal: number;
  };
  finance: {
    totalIncome: number;
    totalExpense: number;
    balance: number;
    byCategory: { category: string; amount: number; type: string }[];
    ledger: {
      date: string;
      description: string;
      debit: number;
      credit: number;
      balance: number;
    }[];
  };
  violations: {
    /** Total pelanggaran santri per divisi (dari class_violations). */
    byDivision: { division: string; count: number }[];
    /** Total pelanggaran santri per kelas. */
    byClass: { class: string; count: number }[];
    /** Matriks kelas × divisi. */
    matrix: { class: string; division: string; count: number }[];
    /** Santri yang melebihi batas (dari violation_exceed). */
    exceed: {
      name: string;
      class: string;
      division: string;
      count: number;
      notes: string | null;
    }[];
  };
  memberViolations: {
    byMember: { name: string; division: string; count: number }[];
    total: number;
    /** Tren pelanggaran anggota OSBA sepanjang tahun ("perbulan" di template). */
    monthlyTrend: { month: number; count: number }[];
  };
  programs: {
    planned: number;
    in_progress: number;
    done: number;
    cancelled: number;
    byDivision: {
      division: string;
      planned: number;
      in_progress: number;
      done: number;
      cancelled: number;
    }[];
  };
  /** Rincian gabungan per divisi. */
  divisions: {
    name: string;
    color: string;
    /** Kriteria penilaian anggota (diisi di halaman Pengaturan). */
    criteria: string | null;
    members: { name: string; role: string; performance: number | null; notes: string | null }[];
    programs: {
      title: string;
      target: string | null;
      pic: string | null;
      status: string;
      progress: number;
    }[];
    violationCount: number;
    /** Berapa minggu aturan divisi ini berjalan pada bulan tsb (keterangan). */
    ruleWeeks: number | null;
    /** "Mukholafah divisi perbulan" — tren pelanggaran divisi ini sepanjang tahun. */
    monthlyTrend: { month: number; count: number }[];
    avgPerformance: number | null;
    /** Pelanggaran kelas yang dicatat oleh divisi ini. */
    classViolations: { class: string; count: number }[];
    frequentMembers: { name: string; count: number }[];
  }[];
  /** Teks laporan yang diedit lewat halaman Pengaturan. */
  texts: {
    salam: string;
    prakata: string;
    penutup: string;
    ttd1: string;
    ttd2: string;
    ttd3: string;
    ttd4: string;
    /** Catatan bebas di akhir laporan (sesuai template docx). */
    catatanOsba: string;
    catatanPembina: string;
  };
}

type StatusKey = "planned" | "in_progress" | "done" | "cancelled";
const STATUS_KEYS: StatusKey[] = ["planned", "in_progress", "done", "cancelled"];

export async function getReportData(month: number, year: number): Promise<ReportData> {
  const supabase = createAdminClient();

  const [
    { data: divisions },
    { count: santriCount },
    { data: members },
    { data: classViolations },
    { data: memberViolations },
    { data: performances },
    { data: programs },
    { count: inventoryCount },
    { data: financeData },
    { data: exceeds },
    { data: texts },
    { data: ruleWeeks },
    { data: cvYear },
    { data: mvYear },
  ] = await Promise.all([
    supabase.from("divisions").select("*").order("name"),
    supabase
      .from("santri")
      .select("*", { count: "exact", head: true })
      .is("deleted_at", null),
    supabase
      .from("division_members")
      .select("*, divisions(name)")
      .or(periodOrLegacy(month, year))
      .eq("is_active", true),
    supabase
      .from("class_violations")
      .select("*, divisions(name)")
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("member_violations")
      .select("*, division_members(name, divisions(name))")
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("member_performance")
      .select("*, division_members(name)")
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("work_programs")
      .select("*, divisions(name)")
      .is("deleted_at", null)
      .or(periodOrLegacy(month, year)),
    supabase
      .from("inventory_items")
      .select("*", { count: "exact", head: true })
      .is("deleted_at", null)
      .or(periodOrLegacy(month, year)),
    supabase
      .from("finance_transactions")
      .select("*")
      .is("deleted_at", null)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("violation_exceed")
      .select("*, santri(full_name, class), divisions(name)")
      .eq("month", month)
      .eq("year", year),
    supabase.from("app_texts").select("*"),
    supabase
      .from("division_rule_weeks")
      .select("division_id, weeks")
      .eq("month", month)
      .eq("year", year),
    // Sepanjang tahun — untuk grafik tren "perbulan" pada template.
    supabase
      .from("class_violations")
      .select("division_id, count, month")
      .eq("year", year),
    supabase
      .from("member_violations")
      .select("count, month")
      .eq("year", year),
  ]);

  const divList = (divisions ?? []) as {
    id: string;
    name: string;
    color: string;
    criteria: string | null;
  }[];
  const memberList = (members ?? []) as {
    id: string;
    name: string;
    division_id: string;
    role_in_division: string;
  }[];
  const cvList = (classViolations ?? []) as {
    class: string;
    division_id: string;
    count: number;
  }[];
  const mvList = (memberViolations ?? []) as {
    member_id: string;
    count: number;
    division_members: { name: string; divisions: { name: string } | null } | null;
  }[];
  const perfList = (performances ?? []) as {
    member_id: string;
    division_id: string;
    performance_pct: number;
    notes: string | null;
  }[];
  const progList = (programs ?? []) as {
    division_id: string | null;
    title: string;
    target: string | null;
    pic: string | null;
    status: string;
    progress: number;
  }[];
  const finList = (financeData ?? []) as {
    type: string;
    amount: number;
    category: string;
    description: string | null;
    occurred_on: string;
  }[];
  const exceedList = (exceeds ?? []) as {
    count: number;
    notes: string | null;
    santri: { full_name: string; class: string } | null;
    divisions: { name: string } | null;
  }[];
  const textMap = new Map(
    ((texts ?? []) as { key: string; value: string }[]).map((t) => [t.key, t.value])
  );
  const weeksByDiv = new Map(
    ((ruleWeeks ?? []) as { division_id: string; weeks: number }[]).map((w) => [
      w.division_id,
      w.weeks,
    ])
  );

  // ---- Tren "perbulan" (Januari–Desember tahun berjalan) ----
  const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
  const cvYearList = (cvYear ?? []) as {
    division_id: string;
    count: number;
    month: number;
  }[];
  /** Tren pelanggaran kelas untuk satu divisi sepanjang tahun. */
  function trendForDivision(divisionId: string) {
    const perMonth = new Map<number, number>();
    cvYearList
      .filter((c) => c.division_id === divisionId)
      .forEach((c) => perMonth.set(c.month, (perMonth.get(c.month) ?? 0) + c.count));
    return MONTHS.map((m) => ({ month: m, count: perMonth.get(m) ?? 0 }));
  }

  const mvPerMonth = new Map<number, number>();
  ((mvYear ?? []) as { count: number; month: number }[]).forEach((m) =>
    mvPerMonth.set(m.month, (mvPerMonth.get(m.month) ?? 0) + m.count)
  );
  const mvMonthlyTrend = MONTHS.map((m) => ({ month: m, count: mvPerMonth.get(m) ?? 0 }));

  const divName = new Map(divList.map((d) => [d.id, d.name]));

  // ---- Pelanggaran santri ----
  const violByDiv = new Map<string, number>();
  const violByClass = new Map<string, number>();
  cvList.forEach((c) => {
    const dn = divName.get(c.division_id) ?? "Tanpa Divisi";
    violByDiv.set(dn, (violByDiv.get(dn) ?? 0) + c.count);
    violByClass.set(c.class, (violByClass.get(c.class) ?? 0) + c.count);
  });

  // ---- Pelanggaran anggota OSBA ----
  const mvByMember = new Map<string, { name: string; division: string; count: number }>();
  mvList.forEach((m) => {
    const e = mvByMember.get(m.member_id) ?? {
      name: m.division_members?.name ?? "(anggota terhapus)",
      division: m.division_members?.divisions?.name ?? "-",
      count: 0,
    };
    e.count += m.count;
    mvByMember.set(m.member_id, e);
  });

  // ---- Kinerja ----
  const perfByMember = new Map(perfList.map((p) => [p.member_id, p]));
  const perfByDiv = new Map<string, { total: number; count: number }>();
  perfList.forEach((p) => {
    const e = perfByDiv.get(p.division_id) ?? { total: 0, count: 0 };
    e.total += p.performance_pct;
    e.count++;
    perfByDiv.set(p.division_id, e);
  });

  // ---- Keuangan ----
  const fCatMap = new Map<string, { amount: number; type: string }>();
  let totalIncome = 0;
  let totalExpense = 0;
  finList.forEach((f) => {
    const amt = Number(f.amount);
    if (f.type === "income") totalIncome += amt;
    else totalExpense += amt;
    const key = `${f.type}:${f.category}`;
    const e = fCatMap.get(key);
    if (e) e.amount += amt;
    else fCatMap.set(key, { amount: amt, type: f.type });
  });

  let running = 0;
  const ledger = [...finList]
    .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
    .map((f) => {
      const amt = Number(f.amount);
      const debit = f.type === "income" ? amt : 0;
      const credit = f.type === "expense" ? amt : 0;
      running += debit - credit;
      return {
        date: f.occurred_on,
        description: f.description ?? f.category,
        debit,
        credit,
        balance: running,
      };
    });

  // ---- Program kerja ----
  const pStatus = { planned: 0, in_progress: 0, done: 0, cancelled: 0 };
  const pByDiv = new Map<
    string,
    { division: string; planned: number; in_progress: number; done: number; cancelled: number }
  >();
  progList.forEach((p) => {
    if (STATUS_KEYS.includes(p.status as StatusKey)) {
      pStatus[p.status as StatusKey]++;
    }
    const dn = p.division_id ? divName.get(p.division_id) ?? "Tanpa Divisi" : "Tanpa Divisi";
    const e =
      pByDiv.get(dn) ??
      { division: dn, planned: 0, in_progress: 0, done: 0, cancelled: 0 };
    if (STATUS_KEYS.includes(p.status as StatusKey)) {
      e[p.status as StatusKey]++;
    }
    pByDiv.set(dn, e);
  });

  // ---- Rincian per divisi ----
  const divisionsDetail = divList.map((d) => {
    const divClassViolations = cvList.filter((c) => c.division_id === d.id);
    const perf = perfByDiv.get(d.id);
    const divMembers = memberList.filter((m) => m.division_id === d.id);

    return {
      name: d.name,
      color: d.color,
      criteria: d.criteria,
      members: divMembers.map((m) => {
        const p = perfByMember.get(m.id);
        return {
          name: m.name,
          role: m.role_in_division,
          performance: p?.performance_pct ?? null,
          notes: p?.notes ?? null,
        };
      }),
      programs: progList
        .filter((p) => p.division_id === d.id)
        .map((p) => ({
          title: p.title,
          target: p.target,
          pic: p.pic,
          status: p.status,
          progress: p.progress,
        })),
      violationCount: divClassViolations.reduce((s, c) => s + c.count, 0),
      ruleWeeks: weeksByDiv.get(d.id) ?? null,
      monthlyTrend: trendForDivision(d.id),
      avgPerformance: perf ? Math.round((perf.total / perf.count) * 10) / 10 : null,
      classViolations: divClassViolations
        .map((c) => ({ class: c.class, count: c.count }))
        .sort((a, b) => b.count - a.count),
      frequentMembers: Array.from(mvByMember.values())
        .filter((m) => m.division === d.name)
        .sort((a, b) => b.count - a.count),
    };
  });

  return {
    period: { month, year },
    summary: {
      santriCount: santriCount ?? 0,
      memberCount: memberList.length,
      divisionCount: divList.length,
      programCount: progList.length,
      inventoryCount: inventoryCount ?? 0,
      violationTotal: cvList.reduce((s, c) => s + c.count, 0),
    },
    finance: {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      byCategory: Array.from(fCatMap.entries()).map(([key, val]) => ({
        category: key.split(":")[1],
        ...val,
      })),
      ledger,
    },
    violations: {
      byDivision: Array.from(violByDiv.entries())
        .map(([division, count]) => ({ division, count }))
        .sort((a, b) => b.count - a.count),
      byClass: CLASSES.map((c) => ({ class: c, count: violByClass.get(c) ?? 0 })).filter(
        (x) => x.count > 0
      ),
      matrix: cvList
        .map((c) => ({
          class: c.class,
          division: divName.get(c.division_id) ?? "-",
          count: c.count,
        }))
        .sort((a, b) => compareClass(a.class, b.class) || a.division.localeCompare(b.division)),
      exceed: exceedList
        .map((e) => ({
          name: e.santri?.full_name ?? "-",
          class: e.santri?.class ?? "-",
          division: e.divisions?.name ?? "-",
          count: e.count,
          notes: e.notes,
        }))
        .sort((a, b) => b.count - a.count),
    },
    memberViolations: {
      byMember: Array.from(mvByMember.values()).sort((a, b) => b.count - a.count),
      total: mvList.reduce((s, m) => s + m.count, 0),
      monthlyTrend: mvMonthlyTrend,
    },
    programs: {
      ...pStatus,
      byDivision: Array.from(pByDiv.values()).sort((a, b) =>
        a.division.localeCompare(b.division)
      ),
    },
    divisions: divisionsDetail,
    texts: {
      salam: textMap.get("laporan_salam") ?? "",
      prakata: textMap.get("laporan_prakata") ?? "",
      penutup: textMap.get("laporan_penutup") ?? "",
      ttd1: textMap.get("laporan_ttd_1") ?? "Ketua OSBA",
      ttd2: textMap.get("laporan_ttd_2") ?? "Wakil Ketua OSBA",
      ttd3: textMap.get("laporan_ttd_3") ?? "Sekretaris I",
      ttd4: textMap.get("laporan_ttd_4") ?? "Sekretaris II",
      catatanOsba: textMap.get("laporan_catatan_osba") ?? "",
      catatanPembina: textMap.get("laporan_catatan_pembina") ?? "",
    },
  };
}
