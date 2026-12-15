import { getPeriod } from "@/lib/period";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteData } from "@/lib/auth";
import { DivisionProfileForm } from "@/components/division-profile-form";
import { monthName, periodOrLegacy } from "@/lib/utils";
import { MonthPicker } from "@/components/month-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Select } from "@/components/ui/select";
import { EditPopover } from "@/components/ui/edit-popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createMember,
  deleteMember,
  savePerformance,
  saveMemberViolation,
  deleteMemberViolation,
  copyDivisionToNextPeriod,
} from "@/lib/actions/division";
import { createProgram, updateProgram, softDeleteProgram } from "../../program-kerja/actions";
import { createItem, updateItem, softDeleteItem } from "../../inventaris/actions";
import type {
  Division,
  DivisionMember,
  MemberPerformance,
  WorkProgram,
  InventoryItem,
  MemberViolation,
  ClassViolation,
} from "@/types/database";
import { Trash2, CopyPlus, Pencil } from "lucide-react";

const DIVISION_ROLES = ["ketua", "wakil", "sekretaris", "bendahara", "anggota"] as const;
const roleLabels: Record<string, string> = {
  ketua: "Ketua",
  wakil: "Wakil",
  sekretaris: "Sekretaris",
  bendahara: "Bendahara",
  anggota: "Anggota",
};

const STATUSES = ["planned", "in_progress", "done", "cancelled"] as const;
const statusLabels: Record<string, string> = {
  planned: "Direncanakan",
  in_progress: "Berjalan",
  done: "Selesai",
  cancelled: "Dibatalkan",
};

function prevPeriod(month: number, year: number) {
  return month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
}

export default async function DivisionPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { bulan?: string; tahun?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteData(profile.role);

  const { data: division } = await supabase
    .from("divisions")
    .select("*")
    .eq("slug", params.slug)
    .single();

  if (!division) notFound();
  const div = division as Division;

  const { month, year } = getPeriod(searchParams);
  const prev = prevPeriod(month, year);

  const [
    { data: allDivisions },
    { data: members },
    { data: performances },
    { data: programs },
    { data: items },
    { data: memberViolations },
    { data: classViolationsNow },
    { data: classViolationsPrev },
  ] = await Promise.all([
    supabase.from("divisions").select("*").order("name"),
    // 3 tabel berikut punya baris warisan tanpa penanda bulan — ikut ditampilkan
    // di semua periode lewat periodOrLegacy(), supaya tidak tersembunyi permanen.
    supabase
      .from("division_members")
      .select("*")
      .eq("division_id", div.id)
      .or(periodOrLegacy(month, year))
      .order("name"),
    supabase
      .from("member_performance")
      .select("*")
      .eq("division_id", div.id)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("work_programs")
      .select("*")
      .is("deleted_at", null)
      .eq("division_id", div.id)
      .or(periodOrLegacy(month, year))
      .order("title"),
    supabase
      .from("inventory_items")
      .select("*")
      .is("deleted_at", null)
      .eq("division_id", div.id)
      .or(periodOrLegacy(month, year))
      .order("name"),
    supabase
      .from("member_violations")
      .select("*, division_members(name)")
      .eq("division_id", div.id)
      .eq("month", month)
      .eq("year", year),
    supabase
      .from("class_violations")
      .select("*")
      .eq("division_id", div.id)
      .eq("month", month)
      .eq("year", year)
      .order("class"),
    supabase
      .from("class_violations")
      .select("*")
      .eq("division_id", div.id)
      .eq("month", prev.month)
      .eq("year", prev.year)
      .order("class"),
  ]);

  const divList = (allDivisions ?? []) as Division[];
  const memberList = (members ?? []) as DivisionMember[];
  const perfByMember = new Map(
    ((performances ?? []) as MemberPerformance[]).map((p) => [p.member_id, p])
  );
  const programList = (programs ?? []) as WorkProgram[];
  const itemList = (items ?? []) as InventoryItem[];
  const mvList = (memberViolations ?? []) as (MemberViolation & {
    division_members: { name: string } | null;
  })[];
  const cvNow = (classViolationsNow ?? []) as ClassViolation[];
  const cvPrev = (classViolationsPrev ?? []) as ClassViolation[];

  const activeMembers = memberList.filter((m) => m.is_active);
  const avgPerformance =
    perfByMember.size > 0
      ? Math.round(
          (Array.from(perfByMember.values()).reduce((s, p) => s + p.performance_pct, 0) /
            perfByMember.size) *
            10
        ) / 10
      : null;
  const programsDone = programList.filter((p) => p.status === "done").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {div.photo_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={div.photo_url}
              alt={`Foto ${div.name}`}
              className="h-11 w-11 shrink-0 rounded-full border border-border object-cover"
            />
          ) : (
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white"
              style={{ backgroundColor: div.color }}
            >
              {div.name.replace(/^Divisi\s+/i, "").charAt(0).toUpperCase()}
            </span>
          )}
          <div>
            <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">{div.name}</h1>
            {div.description && (
              <p className="text-sm text-[hsl(var(--muted-foreground))]">{div.description}</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <MonthPicker month={month} year={year} />
          {writable && (memberList.length > 0 || programList.length > 0 || itemList.length > 0) && (
            <form action={copyDivisionToNextPeriod}>
              <input type="hidden" name="division_id" value={div.id} />
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="year" value={year} />
              <SubmitButton type="submit" variant="outline" size="sm" title="Salin anggota, program & inventaris divisi ini ke bulan berikutnya">
                <CopyPlus className="mr-1 h-4 w-4" />
                Salin ke Bulan Berikutnya
              </SubmitButton>
            </form>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[hsl(var(--muted-foreground))]">Anggota Aktif</p>
            <p className="mt-1 text-2xl font-bold">{activeMembers.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[hsl(var(--muted-foreground))]">Rata-rata Kinerja</p>
            <p className="mt-1 text-2xl font-bold">
              {avgPerformance !== null ? `${avgPerformance}%` : "-"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[hsl(var(--muted-foreground))]">Program Selesai</p>
            <p className="mt-1 text-2xl font-bold">
              {programsDone}/{programList.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-[hsl(var(--muted-foreground))]">Inventaris</p>
            <p className="mt-1 text-2xl font-bold">{itemList.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Anggota & Kinerja */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base">Anggota &amp; Kinerja</CardTitle>
            <span className="text-xs text-[hsl(var(--muted-foreground))]">{monthName(month)} {year}</span>
          </CardHeader>
          <CardContent className="space-y-4">
            {writable && (
              <form action={createMember} className="flex flex-wrap gap-2">
                <input type="hidden" name="division_id" value={div.id} />
                <input type="hidden" name="month" value={month} />
                <input type="hidden" name="year" value={year} />
                <input type="hidden" name="is_active" value="on" />
                <Input name="name" placeholder="Nama anggota" required className="flex-1 min-w-32" />
                <Select name="role_in_division" defaultValue="anggota" aria-label="Jabatan" className="w-32">
                  {DIVISION_ROLES.map((r) => (
                    <option key={r} value={r}>{roleLabels[r]}</option>
                  ))}
                </Select>
                <SubmitButton type="submit" size="sm">+ Tambah</SubmitButton>
              </form>
            )}

            <div className="space-y-3">
              {memberList.map((m) => {
                const perf = perfByMember.get(m.id);
                return (
                  <div key={m.id} className="border-b border-[hsl(var(--border))] pb-3 last:border-0">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">{m.name}</p>
                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                          {roleLabels[m.role_in_division] ?? m.role_in_division}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">
                          {perf ? `${perf.performance_pct}%` : "-%"}
                        </span>
                        {writable && (
                          <form action={deleteMember}>
                            <input type="hidden" name="id" value={m.id} />
                            <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus anggota ini dari divisi?" aria-label="Hapus">
                              <Trash2 className="h-3.5 w-3.5 text-red-500" />
                            </SubmitButton>
                          </form>
                        )}
                      </div>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                      <div
                        className="h-full rounded-full bg-[hsl(var(--primary))]"
                        style={{ width: `${perf?.performance_pct ?? 0}%` }}
                      />
                    </div>
                    {writable && (
                      <form action={savePerformance} className="mt-2 flex gap-2">
                        <input type="hidden" name="member_id" value={m.id} />
                        <input type="hidden" name="division_id" value={div.id} />
                        <input type="hidden" name="month" value={month} />
                        <input type="hidden" name="year" value={year} />
                        <Input
                          name="performance_pct"
                          type="number"
                          min={0}
                          max={100}
                          // Kosong (bukan 0) bila belum dinilai: dengan 0, menekan
                          // Simpan untuk catatan saja ikut mencatat kinerja 0%.
                          defaultValue={perf?.performance_pct ?? ""}
                          placeholder="0–100"
                          required
                          className="h-8 w-20"
                        />
                        <Input
                          name="notes"
                          placeholder="Catatan kinerja"
                          defaultValue={perf?.notes ?? ""}
                          className="h-8 flex-1"
                        />
                        <SubmitButton type="submit" size="sm" variant="outline">Simpan</SubmitButton>
                      </form>
                    )}
                    {perf?.notes && !writable && (
                      <p className="mt-1 text-xs italic text-[hsl(var(--muted-foreground))]">
                        {perf.notes}
                      </p>
                    )}
                  </div>
                );
              })}
              {memberList.length === 0 && (
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  Belum ada anggota periode ini
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Program Kerja */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Program Kerja</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {writable && (
              <form action={createProgram} className="grid grid-cols-2 gap-2">
                <input type="hidden" name="division_id" value={div.id} />
                <input type="hidden" name="month" value={month} />
                <input type="hidden" name="year" value={year} />
                <input type="hidden" name="status" value="planned" />
                <input type="hidden" name="progress" value="0" />
                <Input name="title" placeholder="Judul program" required className="col-span-2" />
                <Input name="target" placeholder="Target" />
                <Input name="pic" placeholder="Penanggung jawab" />
                <SubmitButton type="submit" size="sm" className="col-span-2">+ Tambah Program</SubmitButton>
              </form>
            )}

            <div className="space-y-3">
              {programList.map((p) => (
                <div key={p.id} className="border-b border-[hsl(var(--border))] pb-3 last:border-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{p.title}</p>
                    {writable && (
                      <form action={softDeleteProgram}>
                        <input type="hidden" name="id" value={p.id} />
                        <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus program kerja ini?" aria-label="Hapus">
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                  <p className="text-xs text-[hsl(var(--muted-foreground))]">
                    {p.target ?? "-"} · PIC: {p.pic ?? "-"}
                  </p>
                  {writable ? (
                    <form action={updateProgram} className="mt-2 flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="title" value={p.title} />
                      <input type="hidden" name="division_id" value={div.id} />
                      <input type="hidden" name="target" value={p.target ?? ""} />
                      <input type="hidden" name="pic" value={p.pic ?? ""} />
                      <input type="hidden" name="month" value={month} />
                      <input type="hidden" name="year" value={year} />
                      <Select name="status" defaultValue={p.status} aria-label="Status program" className="h-8 w-32 text-xs">
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{statusLabels[s]}</option>
                        ))}
                      </Select>
                      <Input
                        name="progress"
                        aria-label="Progress (%)"
                        type="number"
                        min={0}
                        max={100}
                        defaultValue={p.progress}
                        className="h-8 w-20"
                      />
                      <SubmitButton type="submit" size="sm" variant="outline">Update</SubmitButton>
                    </form>
                  ) : (
                    <span className="text-xs">{statusLabels[p.status]} · {p.progress}%</span>
                  )}
                </div>
              ))}
              {programList.length === 0 && (
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  Belum ada program kerja periode ini
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Inventaris */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Inventaris</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {writable && (
            <form action={createItem} className="grid gap-2 sm:grid-cols-5">
              <input type="hidden" name="division_id" value={div.id} />
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="year" value={year} />
              <Input name="name" placeholder="Nama barang" required />
              <Input name="quantity" type="number" min={1} defaultValue={1} />
              <Select name="condition" defaultValue="baik">
                <option value="baik">Baik</option>
                <option value="rusak ringan">Rusak Ringan</option>
                <option value="rusak berat">Rusak Berat</option>
              </Select>
              <Input name="location" placeholder="Lokasi" />
              <div className="flex gap-2">
                <Input name="pic" placeholder="PIC" className="flex-1" />
                <SubmitButton type="submit" size="sm">+ Tambah</SubmitButton>
              </div>
            </form>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-[hsl(var(--muted))]">
                  <th className="px-3 py-2 text-left font-medium">Barang</th>
                  <th className="px-3 py-2 text-right font-medium">Jml</th>
                  <th className="px-3 py-2 text-left font-medium">Kondisi</th>
                  <th className="px-3 py-2 text-left font-medium">Lokasi</th>
                  {writable && <th className="px-3 py-2 text-right font-medium sticky right-0 bg-muted shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {itemList.map((it) => (
                  <tr key={it.id} className="border-b">
                    <td className="px-3 py-2">{it.name}</td>
                    <td className="px-3 py-2 text-right">{it.quantity}</td>
                    <td className="px-3 py-2">{it.condition}</td>
                    <td className="px-3 py-2">{it.location ?? "-"}</td>
                    {writable && (
                      <td className="px-3 py-2 text-right sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">
                        <div className="flex items-center justify-end gap-1">
                          <EditPopover title="Edit Barang">
                              <form action={updateItem} className="space-y-3">
                                <input type="hidden" name="id" value={it.id} />
                                <input type="hidden" name="division_id" value={div.id} />
                                <input type="hidden" name="month" value={it.month ?? month} />
                                <input type="hidden" name="year" value={it.year ?? year} />
                                <div className="space-y-1">
                                  <Label htmlFor={`item-name-${it.id}`}>Nama Barang</Label>
                                  <Input id={`item-name-${it.id}`} name="name" defaultValue={it.name} required />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`item-qty-${it.id}`}>Jumlah</Label>
                                  <Input id={`item-qty-${it.id}`} name="quantity" type="number" min={0} defaultValue={it.quantity} required />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`item-cond-${it.id}`}>Kondisi</Label>
                                  <Select id={`item-cond-${it.id}`} name="condition" defaultValue={it.condition} required>
                                    <option value="baik">Baik</option>
                                    <option value="rusak ringan">Rusak Ringan</option>
                                    <option value="rusak berat">Rusak Berat</option>
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`item-loc-${it.id}`}>Lokasi</Label>
                                  <Input id={`item-loc-${it.id}`} name="location" defaultValue={it.location ?? ""} />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`item-pic-${it.id}`}>PIC</Label>
                                  <Input id={`item-pic-${it.id}`} name="pic" defaultValue={it.pic ?? ""} />
                                </div>
                                <SubmitButton type="submit" size="sm" className="w-full">
                                  Simpan Perubahan
                                </SubmitButton>
                              </form>
</EditPopover>
                          <form action={softDeleteItem}>
                            <input type="hidden" name="id" value={it.id} />
                            <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus barang ini dari inventaris?" aria-label="Hapus">
                              <Trash2 className="h-3.5 w-3.5 text-red-500" />
                            </SubmitButton>
                          </form>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {itemList.length === 0 && (
                  <tr>
                    <td colSpan={writable ? 5 : 4} className="px-3 py-6 text-center text-[hsl(var(--muted-foreground))]">
                      Belum ada inventaris
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Pelanggaran Anggota OSBA */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Pelanggaran Anggota OSBA</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {writable && (
            <form action={saveMemberViolation} className="grid gap-2 sm:grid-cols-4">
              <input type="hidden" name="division_id" value={div.id} />
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="year" value={year} />
              <Select name="member_id" required>
                <option value="">— Anggota —</option>
                {memberList.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </Select>
              <Select name="category_division_id" required>
                <option value="">— Pelanggaran divisi —</option>
                {divList.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </Select>
              <Input name="count" type="number" min={1} defaultValue={1} />
              <SubmitButton type="submit" size="sm">+ Catat</SubmitButton>
            </form>
          )}
          <div className="space-y-2">
            {mvList.map((mv) => (
              <div key={mv.id} className="flex items-center justify-between rounded-md bg-[hsl(var(--muted))] px-3 py-2 text-sm">
                <span>{mv.division_members?.name ?? "-"}</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-red-600">{mv.count}x</span>
                  {writable && (
                    <form action={deleteMemberViolation}>
                      <input type="hidden" name="id" value={mv.id} />
                      <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus catatan pelanggaran anggota ini?" aria-label="Hapus">
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </SubmitButton>
                    </form>
                  )}
                </div>
              </div>
            ))}
            {mvList.length === 0 && (
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                Tidak ada pelanggaran anggota bulan ini
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Pelanggaran Kelas: bulan ini vs bulan lalu */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Pelanggaran Kelas Bulan Ini <span className="font-normal text-[hsl(var(--muted-foreground))]">{monthName(month)} {year}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {cvNow.length === 0 ? (
              <p className="text-sm text-[hsl(var(--muted-foreground))]">Tidak ada pelanggaran</p>
            ) : (
              <div className="space-y-1">
                {cvNow.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-sm">
                    <span>{c.class}</span>
                    <span className="font-semibold">{c.count}x</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              History Bulan Lalu <span className="font-normal text-[hsl(var(--muted-foreground))]">{monthName(prev.month)} {prev.year}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {cvPrev.length === 0 ? (
              <p className="text-sm text-[hsl(var(--muted-foreground))]">Tidak ada data bulan lalu</p>
            ) : (
              <div className="space-y-1">
                {cvPrev.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-sm">
                    <span>{c.class}</span>
                    <span className="font-semibold">{c.count}x</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {writable && (
        <DivisionProfileForm
          division={{
            id: div.id,
            name: div.name,
            slug: div.slug,
            color: div.color,
            description: div.description,
            criteria: div.criteria,
            photo_url: div.photo_url,
          }}
        />
      )}
    </div>
  );
}
