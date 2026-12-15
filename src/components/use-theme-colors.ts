"use client";

import { useEffect, useState } from "react";

export interface ThemeColors {
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  muted: string;
}

/** Nilai awal (mode terang) — dipakai saat render server & sebelum efek jalan. */
const LIGHT_FALLBACK: ThemeColors = {
  chart1: "hsl(204 49% 58%)",
  chart2: "hsl(8 65% 58%)",
  chart3: "hsl(204 45% 33%)",
  chart4: "hsl(38 72% 52%)",
  chart5: "hsl(268 38% 62%)",
  muted: "hsl(205 12% 38%)",
};

function read(): ThemeColors {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string) => `hsl(${s.getPropertyValue(name).trim()})`;
  return {
    chart1: v("--chart-1"),
    chart2: v("--chart-2"),
    chart3: v("--chart-3"),
    chart4: v("--chart-4"),
    chart5: v("--chart-5"),
    muted: v("--muted-foreground"),
  };
}

/**
 * Halaman-halaman lama mengirim warna hex tetap (mis. hijau `#0d8a5f`).
 * Warna itu diterjemahkan ke token tema di sini supaya ikut berganti saat
 * mode malam — hijau tua nyaris tak terlihat di latar gelap, sedangkan
 * lime tetap jelas. Warna lain yang tidak dikenal dipakai apa adanya.
 */
export function resolveChartColor(color: string, c: ThemeColors): string {
  switch (color.toLowerCase()) {
    case "#0d8a5f":
    case "#38a169":
      return c.chart1;
    case "#e53e3e":
      return c.chart2;
    case "#3182ce":
      return c.chart3;
    case "#d69e2e":
      return c.chart4;
    case "#805ad5":
      return c.chart5;
    case "#718096":
      return c.muted;
    default:
      return color;
  }
}

/**
 * Warna grafik yang mengikuti tema aktif.
 *
 * Recharts memberi warna lewat atribut SVG (`fill="..."`), dan atribut SVG
 * tidak bisa membaca `var(--x)`. Jadi nilainya dibaca dari CSS variable lalu
 * dibaca ulang setiap class `dark` di <html> berubah.
 */
export function useThemeColors(): ThemeColors {
  const [colors, setColors] = useState<ThemeColors>(LIGHT_FALLBACK);

  useEffect(() => {
    setColors(read());
    const obs = new MutationObserver(() => setColors(read()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  return colors;
}
