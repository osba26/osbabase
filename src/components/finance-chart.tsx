"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useThemeColors } from "@/components/use-theme-colors";

interface FinanceMonthly {
  month: string;
  income: number;
  expense: number;
}

/** Rp 1.500.000 → "1,5 jt" supaya label sumbu Y tidak memakan lebar grafik. */
function compactRupiah(v: number) {
  return new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(v);
}

export function FinanceChart({ data }: { data: FinanceMonthly[] }) {
  const c = useThemeColors();
  const hasData = data.some((d) => d.income > 0 || d.expense > 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <CardTitle className="text-base">Pemasukan vs Pengeluaran</CardTitle>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.chart1 }} />
              Pemasukan
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.chart2 }} />
              Pengeluaran
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[260px]">
          {!hasData ? (
            <div className="flex h-full items-center justify-center rounded-2xl bg-muted/60 text-sm text-muted-foreground">
              Belum ada transaksi tahun ini
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis fontSize={11} tickLine={false} axisLine={false} tickFormatter={compactRupiah} />
                <Tooltip formatter={(value: number) => new Intl.NumberFormat("id-ID").format(value)} />
                <Bar dataKey="income" name="Pemasukan" fill={c.chart1} radius={[6, 6, 6, 6]} maxBarSize={18} />
                <Bar dataKey="expense" name="Pengeluaran" fill={c.chart2} radius={[6, 6, 6, 6]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
