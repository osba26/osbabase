"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useThemeColors, resolveChartColor } from "@/components/use-theme-colors";

const DEFAULT_COLORS = [
  "#0d8a5f", "#e53e3e", "#3182ce", "#d69e2e", "#805ad5",
  "#dd6b20", "#38a169", "#319795", "#718096", "#b83280",
];

/**
 * Donut dengan total di tengah dan legenda buatan sendiri (bukan Legend
 * bawaan Recharts): legenda bawaan bisa menumpuk/terpotong saat nama
 * kategori panjang, sedangkan daftar HTML di bawah ini terlipat rapi.
 */
export function GenericPieChart({
  title,
  data,
  colors,
  emptyText = "Belum ada data",
}: {
  title: string;
  data: { name: string; value: number }[];
  colors?: string[];
  emptyText?: string;
}) {
  const theme = useThemeColors();
  const palette = (colors ?? DEFAULT_COLORS).map((c) => resolveChartColor(c, theme));
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center rounded-2xl bg-muted/60 text-sm text-muted-foreground">
            {emptyText}
          </div>
        ) : (
          // Donut di atas, legenda di bawah — selalu. Versi berdampingan
          // membuat legenda terjepit (nama kategori tampil ~28px) saat kartu
          // hanya setengah lebar layar, karena breakpoint layar tidak tahu
          // lebar kartunya.
          <div className="flex flex-col items-center gap-5">
            <div className="relative h-[200px] w-[200px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={2}
                    cornerRadius={6}
                    dataKey="value"
                    stroke="none"
                  >
                    {data.map((_, index) => (
                      <Cell key={index} fill={palette[index % palette.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="tabular text-2xl font-semibold leading-none">{total}</span>
                <span className="mt-1 text-[11px] text-muted-foreground">Total</span>
              </div>
            </div>

            {/* auto-fill minmax: jumlah kolom legenda mengikuti lebar KARTU
                (1 kolom di kartu sempit, 2–3 di kartu lebar), bukan lebar layar. */}
            <ul className="grid w-full min-w-0 gap-x-6 gap-y-2 [grid-template-columns:repeat(auto-fill,minmax(11rem,1fr))]">
              {data.map((d, i) => (
                <li key={d.name} className="flex min-w-0 items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: palette[i % palette.length] }}
                    />
                    <span className="truncate text-muted-foreground" title={d.name}>
                      {d.name}
                    </span>
                  </span>
                  <span className="tabular shrink-0 font-semibold">{d.value}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
