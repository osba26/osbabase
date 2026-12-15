import { getPeriod } from "@/lib/period";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteData } from "@/lib/auth";
import { monthName } from "@/lib/utils";
import { MonthPicker } from "@/components/month-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { EditPopover } from "@/components/ui/edit-popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  updateLimit,
  resetLimit,
  resetAllLimits,
  saveExceedByName,
  saveExceed,
  deleteExceed,
} from "./actions";
import { CLASSES, type ViolationLimit, type ViolationExceed, type Division, type Santri } from "@/types/database";
import { Trash2, Pencil, ShieldCheck, RotateCcw } from "lucide-react";

export default async function BatasPelanggaranPage({
  searchParams,
}: {
  searchParams: { bulan?: string; tahun?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteData(profile.role);

  const { month, year } = getPeriod(searchParams);

  const [
    { data: limits },
    { data: divisions },
    { data: exceeds },
    { data: santriList },
  ] = await Promise.all([
    supabase.from("violation_limits").select("*, divisions(name)"),
    supabase.from("divisions").select("*").order("name"),
    supabase
      .from("violation_exceed")
      .select("*, santri(full_name, class), divisions(name)")
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("santri")
      .select("id, full_name, class")
      .is("deleted_at", null)
      .order("full_name"),
  ]);

  const limitList = (limits ?? []) as (ViolationLimit & {
    divisions: { name: string } | null;
  })[];
  const divList = (divisions ?? []) as Division[];
  const exceedList = (exceeds ?? []) as (ViolationExceed & {
    santri: { full_name: string; class: string } | null;
    divisions: { name: string } | null;
  })[];
  const santris = (santriList ?? []) as Pick<Santri, "id" | "full_name" | "class">[];

  /**
   * Batas berlaku per bulan. Kalau bulan yang dibuka belum punya angka
   * sendiri, pakai bulan sebelumnya yang paling dekat (diwariskan), lalu
   * baris bawaan tanpa month/year, terakhir 10. Jadi tidak perlu mengisi
   * ulang 10 divisi tiap ganti bulan, tapi tiap bulan tetap bisa berbeda.
   */
  const periodKey = year * 12 + month;
  function resolveLimit(divisionId: string): { value: number; exact: boolean } {
    const forDiv = limitList.filter((l) => l.division_id === divisionId);

    const exact = forDiv.find((l) => l.month === month && l.year === year);
    if (exact) return { value: exact.monthly_limit, exact: true };

    const earlier = forDiv
      .filter((l) => l.month !== null && l.year !== null)
      .filter((l) => l.year! * 12 + l.month! < periodKey)
      .sort((a, b) => b.year! * 12 + b.month! - (a.year! * 12 + a.month!))[0];
    if (earlier) return { value: earlier.monthly_limit, exact: false };

    const legacy = forDiv.find((l) => l.month === null || l.year === null);
    if (legacy) return { value: legacy.monthly_limit, exact: false };

    return { value: 10, exact: false };
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Batas Pelanggaran</h1>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              Santri melebihi batas — {monthName(month)} {year}
            </p>
          </div>
        </div>
        <MonthPicker month={month} year={year} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Kustomisasi batas per divisi — hanya berlaku di halaman ini,
            tidak dipakai sebagai standar global di halaman lain. */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                Kustomisasi Batas per Divisi — {monthName(month)} {year}
              </CardTitle>
              {writable && (
                <form action={resetAllLimits}>
                  <input type="hidden" name="month" value={month} />
                  <input type="hidden" name="year" value={year} />
                  <SubmitButton
                    variant="outline"
                    size="sm"
                    pendingText="Mereset…"
                    title="Hapus semua batas khusus bulan ini — kembali ke nilai bawaan/warisan"
                  >
                    <RotateCcw className="mr-1 h-3.5 w-3.5" />
                    Reset Semua
                  </SubmitButton>
                </form>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <p className="px-4 pb-3 text-xs text-[hsl(var(--muted-foreground))]">
              Batas berlaku per bulan. Angka bertanda{" "}
              <span className="italic">diwariskan</span> masih mengikuti bulan
              sebelumnya — tekan Simpan untuk menetapkannya khusus bulan ini.
            </p>
            <div className="divide-y divide-[hsl(var(--border))]">
              {divList.map((d) => {
                const limit = resolveLimit(d.id);
                return (
                /* key memuat nilai efektifnya: begitu batas berubah (Simpan
                   atau Reset), seluruh baris di-mount ulang sehingga kotak
                   angkanya ikut menampilkan nilai terbaru. Tanpa ini React
                   mempertahankan isi DOM lama dan angkanya terlihat basi. */
                <div
                  key={`${d.id}-${limit.value}-${limit.exact}`}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  {/* Label "diwariskan" di bawah nama (bukan di sampingnya),
                      supaya nama divisi tidak terpotong oleh label + kotak angka. */}
                  <div className="flex min-w-0 items-start gap-2">
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium leading-snug">
                        {d.name.replace(/^Divisi\s+/i, "")}
                      </p>
                      {!limit.exact && (
                        <span className="mt-0.5 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] italic text-muted-foreground">
                          diwariskan
                        </span>
                      )}
                    </div>
                  </div>
                  {writable ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <form action={updateLimit} className="flex items-center gap-2">
                        <input type="hidden" name="division_id" value={d.id} />
                        <input type="hidden" name="month" value={month} />
                        <input type="hidden" name="year" value={year} />
                        <Input
                          name="monthly_limit"
                          aria-label={`Batas bulanan ${d.name}`}
                          type="number"
                          min={0}
                          defaultValue={limit.value}
                          className="h-8 w-20"
                        />
                        <SubmitButton size="sm" variant="outline" pendingText="…">
                          Simpan
                        </SubmitButton>
                      </form>
                      {/* Hanya relevan kalau bulan ini punya angka sendiri */}
                      {limit.exact && (
                        <form action={resetLimit}>
                          <input type="hidden" name="division_id" value={d.id} />
                          <input type="hidden" name="month" value={month} />
                          <input type="hidden" name="year" value={year} />
                          <SubmitButton
                            size="sm"
                            variant="ghost"
                            title="Kembalikan ke nilai bawaan/warisan"
                          >
                            <RotateCcw className="h-3.5 w-3.5 text-[hsl(var(--muted-foreground))]" />
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  ) : (
                    <span className="text-sm font-semibold">{limit.value}</span>
                  )}
                </div>
                );
              })}
              {divList.length === 0 && (
                <p className="px-4 py-6 text-sm text-[hsl(var(--muted-foreground))]">
                  Belum ada divisi
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Catat santri melebihi batas */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Catat Santri Melebihi Batas</CardTitle>
          </CardHeader>
          <CardContent>
            {!writable ? (
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                Anda tidak memiliki akses untuk mencatat data ini.
              </p>
            ) : (
              <form action={saveExceedByName} className="grid gap-4 sm:grid-cols-2">
                <input type="hidden" name="month" value={month} />
                <input type="hidden" name="year" value={year} />
                <div className="space-y-2">
                  <Label htmlFor="santri_name">Nama Santri (ketik / cari)</Label>
                  <Input
                    id="santri_name"
                    name="santri_name"
                    list="santri-suggestions"
                    placeholder="Ketik nama, otomatis muncul saran"
                    autoComplete="off"
                    required
                  />
                  <datalist id="santri-suggestions">
                    {santris.map((s) => (
                      <option key={s.id} value={s.full_name} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="class">Kelas (jika nama baru)</Label>
                  <Select id="class" name="class" defaultValue="">
                    <option value="">— Otomatis / pilih —</option>
                    {CLASSES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="division_id">Aturan Divisi</Label>
                  <Select id="division_id" name="division_id" required>
                    <option value="">— Pilih Divisi —</option>
                    {divList.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="count">Jumlah Pelanggaran</Label>
                  <Input id="count" name="count" type="number" min={0} defaultValue={1} required />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="notes">Catatan</Label>
                  <Input id="notes" name="notes" placeholder="Keterangan" />
                </div>
                <Button
                  type="submit"
                  className="sm:col-span-2 bg-orange-500 text-white hover:bg-orange-600"
                >
                  Catat
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Daftar santri melebihi batas */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Santri Melebihi Batas — {monthName(month)} {year}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-[hsl(var(--muted))]">
                  <th className="px-4 py-3 text-left font-medium">Nama</th>
                  <th className="px-4 py-3 text-left font-medium">Kelas</th>
                  <th className="px-4 py-3 text-left font-medium">Divisi</th>
                  <th className="px-4 py-3 text-right font-medium">Jumlah</th>
                  <th className="px-4 py-3 text-left font-medium">Catatan</th>
                  {writable && <th className="px-4 py-3 text-right font-medium sticky right-0 bg-muted shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {exceedList
                  .slice()
                  .sort((a, b) => b.count - a.count)
                  .map((e) => (
                    <tr key={e.id} className="border-b">
                      <td className="px-4 py-3 font-medium">{e.santri?.full_name ?? "-"}</td>
                      <td className="px-4 py-3">{e.santri?.class ?? "-"}</td>
                      <td className="px-4 py-3">{e.divisions?.name ?? "-"}</td>
                      <td className="px-4 py-3 text-right font-semibold text-red-600">{e.count}</td>
                      <td className="px-4 py-3">{e.notes ?? "-"}</td>
                      {writable && (
                        <td className="px-4 py-3 text-right sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">
                          <div className="flex items-center justify-end gap-1">
                            <EditPopover title="Edit Pelanggaran Santri">
                                <form action={saveExceed} className="space-y-3">
                                  <input type="hidden" name="santri_id" value={e.santri_id} />
                                  <input type="hidden" name="division_id" value={e.division_id} />
                                  <input type="hidden" name="month" value={month} />
                                  <input type="hidden" name="year" value={year} />
                                  <p className="text-sm font-medium">{e.santri?.full_name ?? "-"}</p>
                                  <div className="space-y-1">
                                    <Label htmlFor={`count-${e.id}`}>Jumlah</Label>
                                    <Input
                                      id={`count-${e.id}`}
                                      name="count"
                                      type="number"
                                      min={0}
                                      defaultValue={e.count}
                                      required
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label htmlFor={`notes-${e.id}`}>Catatan</Label>
                                    <Input id={`notes-${e.id}`} name="notes" defaultValue={e.notes ?? ""} />
                                  </div>
                                  <Button type="submit" size="sm" className="w-full">
                                    Simpan Perubahan
                                  </Button>
                                </form>
</EditPopover>
                            <form action={deleteExceed}>
                              <input type="hidden" name="id" value={e.id} />
                              <SubmitButton variant="ghost" size="sm" confirm="Hapus catatan santri melebihi batas ini?" aria-label="Hapus">
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </SubmitButton>
                            </form>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                {exceedList.length === 0 && (
                  <tr>
                    <td colSpan={writable ? 6 : 5} className="px-4 py-8 text-center text-[hsl(var(--muted-foreground))]">
                      Tidak ada santri yang melebihi batas pada periode ini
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
