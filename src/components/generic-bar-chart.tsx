"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useThemeColors, resolveChartColor } from "@/components/use-theme-colors";

export function GenericBarChart({
  title,
  data,
  dataKey = "value",
  color = "#0d8a5f",
  emptyText = "Belum ada data",
}: {
  title: string;
  data: { name: string; value: number }[];
  dataKey?: string;
  color?: string;
  emptyText?: string;
}) {
  const theme = useThemeColors();
  const fill = resolveChartColor(color, theme);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[260px]">
          {data.every((d) => d.value === 0) ? (
            <div className="flex h-full items-center justify-center rounded-2xl bg-muted/60 text-sm text-muted-foreground">
              {emptyText}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="name"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                  tickMargin={8}
                />
                <YAxis fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey={dataKey} fill={fill} radius={[8, 8, 8, 8]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
