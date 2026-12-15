"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useThemeColors } from "@/components/use-theme-colors";

export interface MatrixBarRow {
  /** Nama kelas, dipakai sebagai label sumbu X. */
  kelas: string;
  /** Sisa kunci: nama divisi → jumlah pelanggaran kelas itu di divisi tsb. */
  [divisi: string]: string | number;
}

/**
 * Pengganti tabel matriks kelas × divisi: satu diagram batang bertumpuk.
 * Tiap batang = satu kelas, tiap potongan = satu divisi, jadi total per kelas
 * langsung terbaca dari tinggi batang sementara rincian divisinya tetap ada
 * di tooltip — tanpa tabel lebar yang harus digeser ke samping di ponsel.
 */
export function ViolationMatrixBarChart({
  title = "Pelanggaran per Kelas",
  divisions,
  colors,
  data,
  emptyText = "Belum ada pelanggaran tercatat pada periode ini",
}: {
  title?: string;
  divisions: string[];
  /**
   * Warna tiap divisi, sejajar dengan `divisions` (kolom `divisions.color`).
   * Palet cadangan hanya 5 warna dan dipakai berulang, sehingga dengan 10
   * divisi dua divisi berbeda mendapat warna yang sama.
   */
  colors?: (string | null | undefined)[];
  data: MatrixBarRow[];
  emptyText?: string;
}) {
  const theme = useThemeColors();
  // Urutan dipilih supaya dua potongan yang bersebelahan dalam tumpukan tidak
  // pernah senada (biru → kuning → ungu → merah → biru tua).
  const palette = [theme.chart1, theme.chart4, theme.chart5, theme.chart2, theme.chart3];
  const isEmpty = data.every((row) =>
    divisions.every((d) => Number(row[d] ?? 0) === 0)
  );

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[320px]">
          {isEmpty ? (
            <div className="flex h-full items-center justify-center rounded-2xl bg-muted/60 px-4 text-center text-sm text-muted-foreground">
              {emptyText}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="kelas"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  tickMargin={8}
                />
                <YAxis fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ paddingTop: 8 }} />
                {divisions.map((d, i) => (
                  <Bar
                    key={d}
                    dataKey={d}
                    stackId="pelanggaran"
                    fill={colors?.[i] || palette[i % palette.length]}
                    maxBarSize={40}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
