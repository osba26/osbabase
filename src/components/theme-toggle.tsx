"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Ganti mode terang ↔ malam. Pilihan disimpan di localStorage dan dibaca
 * skrip awal di layout.tsx pada kunjungan berikutnya.
 *
 * Kedua ikon selalu dirender dan disembunyikan lewat CSS (`dark:`), bukan
 * lewat state React — server tidak tahu tema pengguna, jadi merender ikon
 * berdasarkan state akan menimbulkan hydration mismatch / ikon salah sesaat.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const toggle = () => {
    const root = document.documentElement;
    const next = !root.classList.contains("dark");
    root.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // mode privat / storage diblokir: tema tetap berganti untuk sesi ini
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Ganti mode terang atau malam"
      title="Ganti mode terang / malam"
      className={cn(
        "relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <Moon className="h-[18px] w-[18px] dark:hidden" />
      <Sun className="hidden h-[18px] w-[18px] dark:block" />
    </button>
  );
}
