import { getPeriod } from "@/lib/period";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteData } from "@/lib/auth";
import { monthName, periodOrLegacy } from "@/lib/utils";
import { MonthPicker } from "@/components/month-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Select } from "@/components/ui/select";
import { EditPopover } from "@/components/ui/edit-popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { GenericPieChart } from "@/components/generic-pie-chart";
import { GenericBarChart } from "@/components/generic-bar-chart";
import {
  createProgram,
  updateProgram,
  softDeleteProgram,
  copyProgramsToNextPeriod,
} from "./actions";
import type { WorkProgram, Division } from "@/types/database";
import { Trash2, Pencil, CopyPlus } from "lucide-react";

const STATUSES = ["planned", "in_progress", "done", "cancelled"] as const;

const statusLabels: Record<string, string> = {
  planned: "Direncanakan",
  in_progress: "Berjalan",
  done: "Selesai",
  cancelled: "Dibatalkan",
};

const statusColors: Record<string, string> = {
  planned: "bg-blue-100 text-blue-700",
  in_progress: "bg-yellow-100 text-yellow-700",
  done: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-600",
};

const STATUS_CHART_COLORS = ["#3182ce", "#d69e2e", "#0d8a5f", "#718096"];

export default async function ProgramKerjaPage({
  searchParams,
}: {
  searchParams: { bulan?: string; tahun?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteData(profile.role);

  const { month, year } = getPeriod(searchParams);

  const [{ data: programs }, { data: divisions }] = await Promise.all([
    supabase
      .from("work_programs")
      .select("*, divisions(name)")
      .is("deleted_at", null)
      .or(periodOrLegacy(month, year))
      .order("division_id")
      .order("title"),
    supabase.from("divisions").select("*").order("name"),
  ]);

  const rows = (programs ?? []) as (WorkProgram & {
    divisions: { name: string } | null;
  })[];
  const divList = (divisions ?? []) as Division[];

  const counts = {
    planned: rows.filter((p) => p.status === "planned").length,
    in_progress: rows.filter((p) => p.status === "in_progress").length,
    done: rows.filter((p) => p.status === "done").length,
    cancelled: rows.filter((p) => p.status === "cancelled").length,
  };

  const pieStatus = STATUSES.map((s) => ({ name: statusLabels[s], value: counts[s] })).filter(
    (d) => d.value > 0
  );

  const divProgress = new Map<string, { total: number; count: number }>();
  rows.forEach((p) => {
    const name = p.divisions?.name?.replace(/^Divisi\s+/i, "") ?? "Tanpa Divisi";
    const e = divProgress.get(name) ?? { total: 0, count: 0 };
    e.total += p.progress;
    e.count++;
    divProgress.set(name, e);
  });
  const barProgressPerDivisi = Array.from(divProgress.entries()).map(([name, v]) => ({
    name,
    value: Math.round((v.total / v.count) * 10) / 10,
  }));

  const avgProgress =
    rows.length > 0
      ? Math.round((rows.reduce((s, p) => s + p.progress, 0) / rows.length) * 10) / 10
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Program Kerja</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            {monthName(month)} {year} — {rows.length} program
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <MonthPicker month={month} year={year} />
          {writable && rows.length > 0 && (
            <form action={copyProgramsToNextPeriod}>
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="year" value={year} />
              <SubmitButton type="submit" variant="outline" size="sm">
                <CopyPlus className="mr-1 h-4 w-4" />
                Salin ke Bulan Berikutnya
              </SubmitButton>
            </form>
          )}
        </div>
      </div>

      {/* Ringkasan status */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {STATUSES.map((s) => (
          <Card key={s}>
            <CardContent className="p-4">
              <p className="text-xs text-[hsl(var(--muted-foreground))]">{statusLabels[s]}</p>
              <p className="mt-1 text-2xl font-bold">{counts[s]}</p>
            </CardContent>
          </Card>
        ))}
        <StatCard title="Rata-rata Progress" value={avgProgress !== null ? `${avgProgress}%` : "-"} />
      </div>

      {rows.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <GenericPieChart title="Status Program" data={pieStatus} colors={STATUS_CHART_COLORS} />
          <GenericBarChart
            title="Rata-rata Progress per Divisi (%)"
            data={barProgressPerDivisi}
            color="#0d8a5f"
          />
        </div>
      )}

      {writable && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tambah Program</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createProgram} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="year" value={year} />
              <div className="space-y-2">
                <Label htmlFor="title">Judul Program</Label>
                <Input id="title" name="title" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="division_id">Divisi</Label>
                <Select id="division_id" name="division_id">
                  <option value="">— Pilih Divisi —</option>
                  {divList.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="target">Target</Label>
                <Input id="target" name="target" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pic">Penanggung Jawab</Label>
                <Input id="pic" name="pic" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select id="status" name="status" defaultValue="planned" required>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{statusLabels[s]}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="progress">Progress (%)</Label>
                <Input id="progress" name="progress" type="number" min={0} max={100} defaultValue={0} required />
              </div>
              <div className="flex items-end">
                <SubmitButton type="submit">Simpan</SubmitButton>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-[hsl(var(--muted))]">
                  <th className="px-4 py-3 text-left font-medium">Program</th>
                  <th className="px-4 py-3 text-left font-medium">Divisi</th>
                  <th className="px-4 py-3 text-left font-medium">Target</th>
                  <th className="px-4 py-3 text-left font-medium">PIC</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Progress</th>
                  {writable && <th className="px-4 py-3 text-right font-medium sticky right-0 bg-muted shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-b">
                    <td className="px-4 py-3 font-medium">{p.title}</td>
                    <td className="px-4 py-3">{p.divisions?.name ?? "-"}</td>
                    <td className="px-4 py-3">{p.target ?? "-"}</td>
                    <td className="px-4 py-3">{p.pic ?? "-"}</td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${statusColors[p.status]}`}>
                        {statusLabels[p.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 overflow-hidden rounded-full bg-gray-200">
                          <div
                            className="h-full rounded-full bg-[hsl(var(--primary))]"
                            style={{ width: `${p.progress}%` }}
                          />
                        </div>
                        <span className="text-xs">{p.progress}%</span>
                      </div>
                    </td>
                    {writable && (
                      <td className="px-4 py-3 text-right sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">
                        <div className="flex items-center justify-end gap-1">
                          <EditPopover title="Edit Program Kerja">
                              <form action={updateProgram} className="space-y-3">
                                <input type="hidden" name="id" value={p.id} />
                                <input type="hidden" name="month" value={p.month ?? month} />
                                <input type="hidden" name="year" value={p.year ?? year} />
                                <div className="space-y-1">
                                  <Label htmlFor={`title-${p.id}`}>Judul</Label>
                                  <Input id={`title-${p.id}`} name="title" defaultValue={p.title} required />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`div-${p.id}`}>Divisi</Label>
                                  <Select id={`div-${p.id}`} name="division_id" defaultValue={p.division_id ?? ""}>
                                    <option value="">— Pilih Divisi —</option>
                                    {divList.map((d) => (
                                      <option key={d.id} value={d.id}>{d.name}</option>
                                    ))}
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`target-${p.id}`}>Target</Label>
                                  <Input id={`target-${p.id}`} name="target" defaultValue={p.target ?? ""} />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`pic-${p.id}`}>PIC</Label>
                                  <Input id={`pic-${p.id}`} name="pic" defaultValue={p.pic ?? ""} />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`status-${p.id}`}>Status</Label>
                                  <Select id={`status-${p.id}`} name="status" defaultValue={p.status} required>
                                    {STATUSES.map((s) => (
                                      <option key={s} value={s}>{statusLabels[s]}</option>
                                    ))}
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`prog-${p.id}`}>Progress (%)</Label>
                                  <Input id={`prog-${p.id}`} name="progress" type="number" min={0} max={100} defaultValue={p.progress} required />
                                </div>
                                <SubmitButton type="submit" size="sm" className="w-full">
                                  Simpan Perubahan
                                </SubmitButton>
                              </form>
</EditPopover>
                          <form action={softDeleteProgram}>
                            <input type="hidden" name="id" value={p.id} />
                            <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus program kerja ini?" aria-label="Hapus">
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </SubmitButton>
                          </form>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={writable ? 7 : 6} className="px-4 py-8 text-center text-[hsl(var(--muted-foreground))]">
                      Belum ada program kerja untuk {monthName(month)} {year}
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
