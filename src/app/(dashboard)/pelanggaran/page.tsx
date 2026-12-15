import { getPeriod } from "@/lib/period";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteData } from "@/lib/auth";
import { monthName, compareClass } from "@/lib/utils";
import { MonthPicker } from "@/components/month-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { ViolationMatrixBarChart } from "@/components/violation-matrix-bar-chart";
import { saveClassViolation, deleteClassViolation, saveRuleWeeks } from "./actions";
import {
  CLASSES,
  type ClassViolation,
  type Division,
  type DivisionRuleWeeks,
} from "@/types/database";
import { Trash2 } from "lucide-react";

const WEEK_OPTIONS = [1, 2, 3, 4, 5];

export default async function PelanggaranPage({
  searchParams,
}: {
  searchParams: { bulan?: string; tahun?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteData(profile.role);

  const { month, year } = getPeriod(searchParams);

  const [{ data: violations }, { data: divisions }, { data: ruleWeeks }] = await Promise.all([
    supabase
      .from("class_violations")
      .select("*, divisions(name, color)")
      .eq("month", month)
      .eq("year", year),
    supabase.from("divisions").select("*").order("name"),
    supabase
      .from("division_rule_weeks")
      .select("*")
      .eq("month", month)
      .eq("year", year),
  ]);

  const rows = (violations ?? []) as (ClassViolation & {
    divisions: { name: string; color: string } | null;
  })[];
  const divList = (divisions ?? []) as Division[];
  const weeksByDiv = new Map(
    ((ruleWeeks ?? []) as DivisionRuleWeeks[]).map((w) => [w.division_id, w.weeks])
  );

  // Matriks kelas × divisi, dibentuk sebagai baris siap pakai untuk diagram
  // batang bertumpuk: satu baris per kelas, satu kunci per divisi.
  const cell = new Map<string, ClassViolation>();
  rows.forEach((r) => cell.set(`${r.class}|${r.division_id}`, r));

  const divLabel = (name: string) => name.replace(/^Divisi\s+/i, "");
  const divLabels = divList.map((d) => divLabel(d.name));
  const chartRows = CLASSES.map((c) => {
    const row: { kelas: string; [divisi: string]: string | number } = { kelas: c };
    divList.forEach((d) => {
      row[divLabel(d.name)] = cell.get(`${c}|${d.id}`)?.count ?? 0;
    });
    return row;
  });

  const totalPerKelas = CLASSES.map((c) => ({
    kelas: c,
    total: rows.filter((r) => r.class === c).reduce((s, r) => s + r.count, 0),
  }));
  const totalPerDivisi = divList.map((d) => ({
    divisi: d.name,
    total: rows.filter((r) => r.division_id === d.id).reduce((s, r) => s + r.count, 0),
  }));
  const grandTotal = rows.reduce((s, r) => s + r.count, 0);

  // Kelas dengan pelanggaran (untuk badge ringkasan)
  const kelasTerisi = totalPerKelas.filter((t) => t.total > 0);
  const kelasTertinggi = kelasTerisi.slice().sort((a, b) => b.total - a.total)[0];
  const kelasTerendah = kelasTerisi.slice().sort((a, b) => a.total - b.total)[0];
  const divisiTeratas = totalPerDivisi
    .filter((d) => d.total > 0)
    .sort((a, b) => b.total - a.total)[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Pelanggaran Santri</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            Rekap per kelas per divisi — {monthName(month)} {year} · total {grandTotal}
          </p>
        </div>
        <MonthPicker month={month} year={year} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Total Pelanggaran" value={grandTotal} />
        <StatCard
          title="Kelas Tertinggi"
          value={kelasTertinggi ? kelasTertinggi.kelas : "-"}
          hint={kelasTertinggi ? `${kelasTertinggi.total}× pelanggaran` : undefined}
          trend="up"
          valueClassName="text-red-600"
        />
        <StatCard
          title="Kelas Terendah"
          value={kelasTerendah ? kelasTerendah.kelas : "-"}
          hint={kelasTerendah ? `${kelasTerendah.total}× pelanggaran` : undefined}
          trend="down"
          valueClassName="text-green-600"
        />
        <StatCard
          title="Divisi Paling Melanggar"
          value={divisiTeratas?.divisi.replace(/^Divisi\s+/i, "") ?? "-"}
          hint={divisiTeratas ? `${divisiTeratas.total}× dicatat` : undefined}
          valueClassName="text-xl"
        />
      </div>

      {writable && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Input / Perbarui Jumlah Pelanggaran</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={saveClassViolation} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="year" value={year} />
              <div className="space-y-2">
                <Label htmlFor="class">Kelas</Label>
                <Select id="class" name="class" required>
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="division_id">Divisi Pencatat</Label>
                <Select id="division_id" name="division_id" required>
                  <option value="">— Pilih Divisi —</option>
                  {divList.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="count">Jumlah Pelanggaran</Label>
                <Input id="count" name="count" type="number" min={0} defaultValue={0} required />
              </div>
              <div className="flex items-end">
                <SubmitButton type="submit">Simpan</SubmitButton>
              </div>
            </form>
            <p className="mt-3 text-xs text-[hsl(var(--muted-foreground))]">
              Menyimpan kombinasi kelas + divisi yang sama akan memperbarui angka yang sudah ada.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Jumlah minggu aturan berjalan — keterangan saja, tidak ikut
          menghitung total pelanggaran di mana pun. */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Minggu Aturan Berjalan — {monthName(month)} {year}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-xs text-[hsl(var(--muted-foreground))]">
            Keterangan berapa minggu aturan tiap divisi benar-benar berjalan bulan ini
            (misal aturan baru mulai minggu ke-3). Tidak memengaruhi angka pelanggaran.
          </p>
          {/* Nama divisi di baris atas, kontrol di baris bawah. Sebelumnya
              keduanya satu baris: di layar laptop kotak pilihan + tombol
              memakan seluruh lebar kartu sehingga nama divisi terjepit jadi
              ~10px dan tidak terbaca sama sekali. */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
            {divList.map((d) => (
              <div
                key={d.id}
                className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-border bg-muted/40 p-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="min-w-0 break-words text-sm font-medium leading-snug">
                    {d.name.replace(/^Divisi\s+/i, "")}
                  </span>
                </div>
                {writable ? (
                  <form action={saveRuleWeeks} className="flex min-w-0 items-center gap-2">
                    <input type="hidden" name="division_id" value={d.id} />
                    <input type="hidden" name="month" value={month} />
                    <input type="hidden" name="year" value={year} />
                    <Select
                      name="weeks"
                      aria-label={`Jumlah minggu ${d.name}`}
                      defaultValue={String(weeksByDiv.get(d.id) ?? 4)}
                      className="h-8 flex-1 text-xs"
                    >
                      {WEEK_OPTIONS.map((w) => (
                        <option key={w} value={w}>
                          {w} minggu
                        </option>
                      ))}
                    </Select>
                    <SubmitButton type="submit" size="sm" variant="outline">
                      Simpan
                    </SubmitButton>
                  </form>
                ) : weeksByDiv.has(d.id) ? (
                  <span className="text-sm font-semibold">{weeksByDiv.get(d.id)} minggu</span>
                ) : (
                  <span className="text-sm text-muted-foreground">Belum diatur</span>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Matriks kelas × divisi — sebagai diagram batang bertumpuk */}
      <ViolationMatrixBarChart
        title={`Pelanggaran per Kelas — ${monthName(month)} ${year}`}
        divisions={divLabels}
        colors={divList.map((d) => d.color)}
        data={chartRows}
      />

      {/* Daftar entri untuk hapus */}
      {writable && rows.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Daftar Entri</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-[hsl(var(--muted))]">
                    <th className="px-4 py-3 text-left font-medium">Kelas</th>
                    <th className="px-4 py-3 text-left font-medium">Divisi</th>
                    <th className="px-4 py-3 text-right font-medium">Jumlah</th>
                    <th className="px-4 py-3 text-right font-medium sticky right-0 bg-muted shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows
                    .slice()
                    .sort(
                      (a, b) =>
                        compareClass(a.class, b.class) ||
                        (a.divisions?.name ?? "").localeCompare(b.divisions?.name ?? "")
                    )
                    .map((r) => (
                      <tr key={r.id} className="border-b">
                        <td className="px-4 py-3">{r.class}</td>
                        <td className="px-4 py-3">{r.divisions?.name ?? "-"}</td>
                        <td className="px-4 py-3 text-right">{r.count}</td>
                        <td className="px-4 py-3 text-right sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">
                          <form action={deleteClassViolation}>
                            <input type="hidden" name="id" value={r.id} />
                            <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus entri pelanggaran ini?" aria-label="Hapus">
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </SubmitButton>
                          </form>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
