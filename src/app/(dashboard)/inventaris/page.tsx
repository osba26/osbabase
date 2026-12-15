import { getPeriod } from "@/lib/period";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteData } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Select } from "@/components/ui/select";
import { EditPopover } from "@/components/ui/edit-popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { GenericPieChart } from "@/components/generic-pie-chart";
import { GenericBarChart } from "@/components/generic-bar-chart";
import { MonthPicker } from "@/components/month-picker";
import { monthName, periodOrLegacy } from "@/lib/utils";
import { createItem, updateItem, softDeleteItem, copyItemsToNextPeriod } from "./actions";
import type { InventoryItem, Division } from "@/types/database";
import { Trash2, Pencil, CopyPlus } from "lucide-react";

const CONDITION_LABELS: Record<string, string> = {
  baik: "Baik",
  "rusak ringan": "Rusak Ringan",
  "rusak berat": "Rusak Berat",
};
const CONDITION_COLORS = ["#0d8a5f", "#d69e2e", "#e53e3e"];

export default async function InventarisPage({
  searchParams,
}: {
  searchParams: { bulan?: string; tahun?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteData(profile.role);

  const { month, year } = getPeriod(searchParams);

  const [{ data: items }, { data: divisions }] = await Promise.all([
    supabase
      .from("inventory_items")
      .select("*, divisions(name)")
      .is("deleted_at", null)
      .or(periodOrLegacy(month, year))
      .order("name"),
    supabase.from("divisions").select("*").order("name"),
  ]);

  const itemRows = (items ?? []) as (InventoryItem & { divisions: { name: string } | null })[];
  const totalUnits = itemRows.reduce((s, it) => s + it.quantity, 0);

  const conditionMap = new Map<string, number>();
  itemRows.forEach((it) => conditionMap.set(it.condition, (conditionMap.get(it.condition) ?? 0) + it.quantity));
  const pieKondisi = Object.keys(CONDITION_LABELS)
    .map((k) => ({ name: CONDITION_LABELS[k], value: conditionMap.get(k) ?? 0 }))
    .filter((d) => d.value > 0);

  const divMap = new Map<string, number>();
  itemRows.forEach((it) => {
    const name = it.divisions?.name?.replace(/^Divisi\s+/i, "") ?? "Tanpa Divisi";
    divMap.set(name, (divMap.get(name) ?? 0) + it.quantity);
  });
  const barPerDivisi = Array.from(divMap.entries()).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Inventaris</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            {monthName(month)} {year} — {itemRows.length} barang
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <MonthPicker month={month} year={year} />
          {writable && (items?.length ?? 0) > 0 && (
            <form action={copyItemsToNextPeriod}>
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

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard title="Jenis Barang" value={itemRows.length} />
        <StatCard title="Total Unit" value={totalUnits} />
        <StatCard title="Kondisi Baik" value={conditionMap.get("baik") ?? 0} />
        <StatCard
          title="Rusak (Ringan+Berat)"
          value={(conditionMap.get("rusak ringan") ?? 0) + (conditionMap.get("rusak berat") ?? 0)}
          trend={(conditionMap.get("rusak ringan") ?? 0) + (conditionMap.get("rusak berat") ?? 0) > 0 ? "up" : "neutral"}
        />
      </div>

      {itemRows.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <GenericPieChart title="Kondisi Barang" data={pieKondisi} colors={CONDITION_COLORS} />
          <GenericBarChart title="Unit per Divisi" data={barPerDivisi} color="#3182ce" />
        </div>
      )}

      {writable && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tambah Barang</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createItem} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="year" value={year} />
              <div className="space-y-2">
                <Label htmlFor="name">Nama Barang</Label>
                <Input id="name" name="name" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="division_id">Divisi</Label>
                <Select id="division_id" name="division_id">
                  <option value="">— Pilih Divisi —</option>
                  {(divisions as Division[])?.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="quantity">Jumlah</Label>
                <Input id="quantity" name="quantity" type="number" min={0} defaultValue={1} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="condition">Kondisi</Label>
                <Select id="condition" name="condition" required>
                  <option value="baik">Baik</option>
                  <option value="rusak ringan">Rusak Ringan</option>
                  <option value="rusak berat">Rusak Berat</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Lokasi</Label>
                <Input id="location" name="location" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pic">Penanggung Jawab</Label>
                <Input id="pic" name="pic" />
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
                  <th className="px-4 py-3 text-left font-medium">Barang</th>
                  <th className="px-4 py-3 text-left font-medium">Divisi</th>
                  <th className="px-4 py-3 text-right font-medium">Jumlah</th>
                  <th className="px-4 py-3 text-left font-medium">Kondisi</th>
                  <th className="px-4 py-3 text-left font-medium">Lokasi</th>
                  <th className="px-4 py-3 text-left font-medium">PIC</th>
                  {writable && <th className="px-4 py-3 text-right font-medium sticky right-0 bg-muted shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {itemRows.map((item) => (
                  <tr key={item.id} className="border-b">
                    <td className="px-4 py-3">{item.name}</td>
                    <td className="px-4 py-3">{item.divisions?.name ?? "-"}</td>
                    <td className="px-4 py-3 text-right">{item.quantity}</td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${
                        item.condition === "baik" ? "bg-green-100 text-green-700" :
                        item.condition === "rusak ringan" ? "bg-yellow-100 text-yellow-700" :
                        "bg-red-100 text-red-700"
                      }`}>
                        {CONDITION_LABELS[item.condition] ?? item.condition}
                      </span>
                    </td>
                    <td className="px-4 py-3">{item.location ?? "-"}</td>
                    <td className="px-4 py-3">{item.pic ?? "-"}</td>
                    {writable && (
                      <td className="px-4 py-3 text-right sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">
                        <div className="flex items-center justify-end gap-1">
                          <EditPopover title="Edit Barang">
                              <form action={updateItem} className="space-y-3">
                                <input type="hidden" name="id" value={item.id} />
                                <input type="hidden" name="month" value={item.month ?? month} />
                                <input type="hidden" name="year" value={item.year ?? year} />
                                <div className="space-y-1">
                                  <Label htmlFor={`name-${item.id}`}>Nama Barang</Label>
                                  <Input id={`name-${item.id}`} name="name" defaultValue={item.name} required />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`division-${item.id}`}>Divisi</Label>
                                  <Select id={`division-${item.id}`} name="division_id" defaultValue={item.division_id ?? ""}>
                                    <option value="">— Pilih Divisi —</option>
                                    {(divisions as Division[])?.map((d) => (
                                      <option key={d.id} value={d.id}>{d.name}</option>
                                    ))}
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`quantity-${item.id}`}>Jumlah</Label>
                                  <Input id={`quantity-${item.id}`} name="quantity" type="number" min={0} defaultValue={item.quantity} required />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`condition-${item.id}`}>Kondisi</Label>
                                  <Select id={`condition-${item.id}`} name="condition" defaultValue={item.condition} required>
                                    <option value="baik">Baik</option>
                                    <option value="rusak ringan">Rusak Ringan</option>
                                    <option value="rusak berat">Rusak Berat</option>
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`location-${item.id}`}>Lokasi</Label>
                                  <Input id={`location-${item.id}`} name="location" defaultValue={item.location ?? ""} />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`pic-${item.id}`}>Penanggung Jawab</Label>
                                  <Input id={`pic-${item.id}`} name="pic" defaultValue={item.pic ?? ""} />
                                </div>
                                <SubmitButton type="submit" size="sm" className="w-full">Simpan Perubahan</SubmitButton>
                              </form>
</EditPopover>
                          <form action={softDeleteItem}>
                            <input type="hidden" name="id" value={item.id} />
                            <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus barang ini dari inventaris?" aria-label="Hapus">
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </SubmitButton>
                          </form>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {itemRows.length === 0 && (
                  <tr>
                    <td colSpan={writable ? 7 : 6} className="px-4 py-8 text-center text-[hsl(var(--muted-foreground))]">
                      Belum ada data inventaris untuk {monthName(month)} {year}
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
