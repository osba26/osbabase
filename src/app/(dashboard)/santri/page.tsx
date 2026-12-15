import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteData } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Select } from "@/components/ui/select";
import { EditPopover } from "@/components/ui/edit-popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createSantri, createSantriBulk, updateSantri, softDeleteSantri } from "./actions";
import { CLASSES, type Santri } from "@/types/database";
import Link from "next/link";
import { Trash2 } from "lucide-react";

export default async function SantriPage({
  searchParams,
}: {
  searchParams: { kelas?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteData(profile.role);

  const kelas = CLASSES.includes(searchParams.kelas as never)
    ? searchParams.kelas
    : undefined;

  let query = supabase
    .from("santri")
    .select("*")
    .is("deleted_at", null)
    .order("class")
    .order("full_name");

  if (kelas) query = query.eq("class", kelas);

  const [{ data: santriList }, { data: allSantri }] = await Promise.all([
    query,
    supabase.from("santri").select("class").is("deleted_at", null),
  ]);
  const rows = (santriList ?? []) as Santri[];
  const allRows = (allSantri ?? []) as { class: string }[];

  // Rekap jumlah santri per kelas (selalu dari data lengkap, tidak terpengaruh filter)
  const countByClass = new Map<string, number>();
  allRows.forEach((s) => countByClass.set(s.class, (countByClass.get(s.class) ?? 0) + 1));
  const totalSantri = allRows.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Data Santri</h1>
        <p className="text-sm text-muted-foreground">
          {kelas ? `Kelas ${kelas} — ${rows.length} santri` : `${totalSantri} santri di ${CLASSES.length} kelas`}
        </p>
      </div>

      {/* Kartu kelas = filter: klik untuk menampilkan santri kelas itu saja.
          Dulu kartu ini hanya pajangan dan mengulang ringkasan di atasnya. */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-7">
        <Link
          href="/santri"
          className={`rounded-2xl border p-3 transition-colors hover:border-primary/40 ${
            !kelas ? "border-primary bg-primary/10" : "border-border bg-card"
          }`}
        >
          <p className="text-sm font-semibold">Semua Kelas</p>
          <p className="mt-1 text-xs text-muted-foreground">{totalSantri} santri</p>
        </Link>
        {CLASSES.map((c) => {
          const count = countByClass.get(c) ?? 0;
          const active = kelas === c;
          return (
            <Link
              key={c}
              href={`/santri?kelas=${c}`}
              aria-current={active ? "true" : undefined}
              className={`rounded-2xl border p-3 transition-colors hover:border-primary/40 ${
                active ? "border-primary bg-primary/10" : "border-border bg-card"
              }`}
            >
              <p className="text-sm font-semibold">Kelas {c}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {count === 0 ? "Belum ada data" : `${count} santri`}
              </p>
            </Link>
          );
        })}
      </div>

      {writable && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tambah Santri</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createSantri} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="full_name">Nama Lengkap</Label>
                <Input id="full_name" name="full_name" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="class">Kelas</Label>
                <Select id="class" name="class" required>
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end">
                <SubmitButton type="submit">Simpan</SubmitButton>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {writable && (
        <Card>
          <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-6 text-base font-semibold">
            Input Massal (banyak santri sekaligus)
            <span className="text-sm font-normal text-muted-foreground group-open:hidden">Buka</span>
            <span className="hidden text-sm font-normal text-muted-foreground group-open:inline">Tutup</span>
          </summary>
          <CardContent className="space-y-3">
            <form action={createSantriBulk} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="bulk">
                  Daftar Nama — satu baris satu santri. Bisa sertakan kelas:{" "}
                  <code className="text-xs">Ahmad, 8A</code>
                </Label>
                <textarea
                  id="bulk"
                  name="bulk"
                  rows={6}
                  className="flex w-full rounded-md border border-[hsl(var(--input))] bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                  placeholder={"Ahmad Fauzi, 7A\nBudi Santoso, 7A\nCitra Lestari, 8B\nDani (pakai kelas default jika tanpa koma)"}
                />
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <Label htmlFor="default_class">Kelas default (untuk baris tanpa kelas)</Label>
                  <Select id="default_class" name="default_class" defaultValue="7A" className="w-32">
                    {CLASSES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </Select>
                </div>
                <SubmitButton type="submit">Simpan Semua</SubmitButton>
              </div>
            </form>
          </CardContent>
          </details>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-[hsl(var(--muted))]">
                  <th className="px-4 py-3 text-left font-medium">Nama</th>
                  <th className="px-4 py-3 text-left font-medium">Kelas</th>
                  {writable && <th className="px-4 py-3 text-right font-medium sticky right-0 bg-muted shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className="border-b">
                    <td className="px-4 py-3 font-medium">{s.full_name}</td>
                    <td className="px-4 py-3">{s.class}</td>
                    {writable && (
                      <td className="px-4 py-3 text-right sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">
                        <div className="flex items-center justify-end gap-1">
                          <EditPopover title="Edit Santri">
                              <form action={updateSantri} className="space-y-3">
                                <input type="hidden" name="id" value={s.id} />
                                <div className="space-y-1">
                                  <Label htmlFor={`name-${s.id}`}>Nama Lengkap</Label>
                                  <Input id={`name-${s.id}`} name="full_name" defaultValue={s.full_name} required />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`class-${s.id}`}>Kelas</Label>
                                  <Select id={`class-${s.id}`} name="class" defaultValue={s.class} required>
                                    {CLASSES.map((c) => (
                                      <option key={c} value={c}>{c}</option>
                                    ))}
                                  </Select>
                                </div>
                                <SubmitButton type="submit" size="sm" className="w-full">
                                  Simpan Perubahan
                                </SubmitButton>
                              </form>
</EditPopover>
                          <form action={softDeleteSantri}>
                            <input type="hidden" name="id" value={s.id} />
                            <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus santri ini? Data santri akan dihapus dari daftar." aria-label="Hapus">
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
                    <td colSpan={writable ? 3 : 2} className="px-4 py-8 text-center text-[hsl(var(--muted-foreground))]">
                      Belum ada data santri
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
