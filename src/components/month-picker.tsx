"use client";

import { useEffect, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { MONTH_NAMES, cn } from "@/lib/utils";

/**
 * Selector periode yang menyimpan pilihan di URL sebagai
 * `?bulan=<1-12>&tahun=<YYYY>`, sesuai kolom integer month/year di database.
 *
 * Dulu memakai `<input type="month">`: Firefox dan Safari desktop tidak
 * mendukungnya (tampil sebagai kotak teks yang harus diketik "2026-08"), dan
 * setelah memilih tidak ada tanda apa pun selama halaman dimuat ulang di
 * server. Sekarang dua <select> biasa + tombol bulan sebelum/berikutnya, dan
 * spinner selama data periode baru dimuat.
 */
export function MonthPicker({
  month,
  year,
  label = "Periode",
}: {
  month: number;
  year: number;
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const thisYear = new Date().getFullYear();
  const years = Array.from(
    new Set([...Array.from({ length: 5 }, (_, i) => thisYear - 3 + i), year])
  ).sort((a, b) => a - b);

  // Ingat periode yang sedang dilihat (lib/period.ts membacanya di server),
  // supaya halaman lain yang dibuka lewat sidebar memakai periode yang sama.
  useEffect(() => {
    document.cookie = `osba_periode=${month}-${year}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
  }, [month, year]);

  const go = (m: number, y: number) => {
    document.cookie = `osba_periode=${m}-${y}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
    const params = new URLSearchParams(searchParams.toString());
    params.set("bulan", String(m));
    params.set("tahun", String(y));
    startTransition(() => router.push(`${pathname}?${params.toString()}`));
  };

  const shift = (delta: number) => {
    const idx = year * 12 + (month - 1) + delta;
    go((idx % 12) + 1, Math.floor(idx / 12));
  };

  const selectClass =
    "h-10 rounded-xl border border-input bg-card px-2.5 text-sm text-foreground hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
  const arrowClass =
    "inline-flex h-10 w-9 shrink-0 items-center justify-center rounded-xl border border-input bg-card text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-60";

  return (
    <div className="space-y-1">
      <span className="flex items-center gap-1.5 text-sm font-medium">
        {label}
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-label="Memuat" />}
      </span>
      <div className={cn("flex items-center gap-1.5", pending && "opacity-70")}>
        <button
          type="button"
          className={arrowClass}
          onClick={() => shift(-1)}
          disabled={pending}
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <select
          aria-label="Bulan"
          className={selectClass}
          value={month}
          disabled={pending}
          onChange={(e) => go(Number(e.target.value), year)}
        >
          {MONTH_NAMES.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Tahun"
          className={selectClass}
          value={year}
          disabled={pending}
          onChange={(e) => go(month, Number(e.target.value))}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={arrowClass}
          onClick={() => shift(1)}
          disabled={pending}
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
