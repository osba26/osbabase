import { getPeriod } from "@/lib/period";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteFinance } from "@/lib/auth";
import { formatRupiah, formatDate, monthName } from "@/lib/utils";
import { MonthPicker } from "@/components/month-picker";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import Link from "next/link";
import { createTransaction, softDeleteTransaction, updateTransaction } from "./actions";
import type { FinanceTransaction } from "@/types/database";
import { Pencil, Trash2 } from "lucide-react";

export default async function KeuanganPage({
  searchParams,
}: {
  searchParams: { bulan?: string; tahun?: string; edit?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteFinance(profile.role);
  const { month, year } = getPeriod(searchParams);

  // Tanggal bawaan form tambah: hari ini (zona WIB; toISOString memakai UTC
  // sehingga sebelum pukul 07.00 hasilnya kemarin). Kalau yang dibuka bulan
  // lain, pakai tanggal 1 bulan itu — dulu selalu hari ini, sehingga transaksi
  // yang ditambah saat membuka Agustus masuk ke Desember dan "hilang" dari layar.
  const todayWib = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const viewedPrefix = `${year}-${String(month).padStart(2, "0")}`;
  const today = todayWib.startsWith(viewedPrefix) ? todayWib : `${viewedPrefix}-01`;

  const [{ data: transactions }, { data: balance }] = await Promise.all([
    supabase
      .from("finance_transactions")
      .select("*")
      .is("deleted_at", null)
      .eq("month", month)
      .eq("year", year)
      .order("occurred_on", { ascending: false }),
    supabase.from("finance_balance").select("*").single(),
  ]);

  const bal = balance as { total_income: number; total_expense: number; balance: number } | null;

  const rows = (transactions ?? []) as FinanceTransaction[];
  const periodIncome = rows
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount), 0);
  const editing = writable ? rows.find((t) => t.id === searchParams.edit) : undefined;
  const periodQuery = `bulan=${month}&tahun=${year}`;

  const periodExpense = rows
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Keuangan</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            {monthName(month)} {year} — {rows.length} transaksi
          </p>
        </div>
        <MonthPicker month={month} year={year} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title={`Pemasukan ${monthName(month)}`} value={formatRupiah(periodIncome)} />
        <StatCard title={`Pengeluaran ${monthName(month)}`} value={formatRupiah(periodExpense)} />
        <StatCard
          title={`Selisih ${monthName(month)}`}
          value={formatRupiah(periodIncome - periodExpense)}
          trend={periodIncome - periodExpense >= 0 ? "down" : "up"}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="Total Pemasukan (semua)" value={formatRupiah(bal?.total_income ?? 0)} />
        <StatCard title="Total Pengeluaran (semua)" value={formatRupiah(bal?.total_expense ?? 0)} />
        <StatCard
          title="Saldo Kas"
          value={formatRupiah(bal?.balance ?? 0)}
          trend={(bal?.balance ?? 0) >= 0 ? "down" : "up"}
          hint={(bal?.balance ?? 0) >= 0 ? "Positif" : "Defisit"}
        />
      </div>

      {writable && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tambah Transaksi</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createTransaction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="type">Jenis</Label>
                <Select id="type" name="type" required>
                  <option value="income">Pemasukan</option>
                  <option value="expense">Pengeluaran</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="amount">Nominal (Rp)</Label>
                <CurrencyInput id="amount" name="amount" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Kategori</Label>
                <Input id="category" name="category" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="occurred_on">Tanggal</Label>
                <Input id="occurred_on" name="occurred_on" type="date" defaultValue={today} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Keterangan</Label>
                <Input id="description" name="description" />
              </div>
              <div className="flex items-end">
                <SubmitButton type="submit">Simpan</SubmitButton>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {editing && (
        <Card className="border-[hsl(var(--primary))]">
          <CardHeader>
            <CardTitle className="text-base">Edit Transaksi</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={updateTransaction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <input type="hidden" name="id" value={editing.id} />
              <div className="space-y-2">
                <Label htmlFor="edit_type">Jenis</Label>
                <Select id="edit_type" name="type" defaultValue={editing.type} required>
                  <option value="income">Pemasukan</option>
                  <option value="expense">Pengeluaran</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_amount">Nominal (Rp)</Label>
                {/* Dibulatkan: "8000.00" dari database akan dibaca 800000 oleh
                    CurrencyInput, yang membuang semua karakter selain angka. */}
                <CurrencyInput
                  id="edit_amount"
                  name="amount"
                  defaultValue={Math.round(Number(editing.amount))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_category">Kategori</Label>
                <Input id="edit_category" name="category" defaultValue={editing.category} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_occurred_on">Tanggal</Label>
                <Input
                  id="edit_occurred_on"
                  name="occurred_on"
                  type="date"
                  defaultValue={editing.occurred_on.slice(0, 10)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_description">Keterangan</Label>
                <Input id="edit_description" name="description" defaultValue={editing.description ?? ""} />
              </div>
              <div className="flex items-end gap-2">
                <SubmitButton type="submit">Simpan Perubahan</SubmitButton>
                <Link
                  href={`/keuangan?${periodQuery}`}
                  className="inline-flex h-10 items-center rounded-full px-4 text-sm text-[hsl(var(--muted-foreground))] hover:underline"
                >
                  Batal
                </Link>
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
                  <th className="px-4 py-3 text-left font-medium">Tanggal</th>
                  <th className="px-4 py-3 text-left font-medium">Jenis</th>
                  <th className="px-4 py-3 text-left font-medium">Kategori</th>
                  <th className="px-4 py-3 text-left font-medium">Keterangan</th>
                  <th className="px-4 py-3 text-right font-medium">Nominal</th>
                  {writable && <th className="px-4 py-3 text-right font-medium sticky right-0 bg-muted shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="border-b">
                    <td className="px-4 py-3">{formatDate(t.occurred_on)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${t.type === "income" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                        {t.type === "income" ? "Masuk" : "Keluar"}
                      </span>
                    </td>
                    <td className="px-4 py-3">{t.category}</td>
                    <td className="px-4 py-3">{t.description ?? "-"}</td>
                    <td className="px-4 py-3 text-right">{formatRupiah(Number(t.amount))}</td>
                    {writable && (
                      <td className="px-4 py-3 text-right sticky right-0 bg-card shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.25)] md:static md:shadow-none">
                        <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/keuangan?${periodQuery}&edit=${t.id}`}
                          aria-label="Edit transaksi"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-[hsl(var(--muted))]"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                        <form action={softDeleteTransaction}>
                          <input type="hidden" name="id" value={t.id} />
                          <SubmitButton variant="ghost" size="sm" type="submit" confirm="Hapus transaksi ini? Saldo kas akan dihitung ulang." aria-label="Hapus">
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
                    <td colSpan={writable ? 6 : 5} className="px-4 py-8 text-center text-[hsl(var(--muted-foreground))]">
                      Belum ada transaksi untuk {monthName(month)} {year}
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
