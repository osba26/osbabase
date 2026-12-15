"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useThemeColors } from "@/components/use-theme-colors";

interface TrendData {
  month: string;
  count: number;
}

/** Grafik area bergradasi (seperti "Total Profit" pada referensi desain). */
export function ViolationTrendChart({ data }: { data: TrendData[] }) {
  const c = useThemeColors();
  const total = data.reduce((s, d) => s + d.count, 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <CardTitle className="text-base">Tren Pelanggaran Bulanan</CardTitle>
          <span className="text-xs text-muted-foreground">
            Setahun: <span className="tabular font-semibold text-foreground">{total}</span>
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[260px]">
          {total === 0 ? (
            // Konsisten dengan grafik lain: garis datar di angka nol terlihat
            // seperti data rusak, pesan kosong lebih jelas.
            <div className="flex h-full items-center justify-center rounded-2xl bg-muted/60 text-sm text-muted-foreground">
              Belum ada pelanggaran tahun ini
            </div>
          ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={c.chart1} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={c.chart1} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis allowDecimals={false} fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="count"
                name="Pelanggaran"
                stroke={c.chart1}
                strokeWidth={2.5}
                fill="url(#trendFill)"
                activeDot={{ r: 5, strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
