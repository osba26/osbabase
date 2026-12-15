"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Panel edit untuk satu baris tabel.
 *
 * Menggantikan pola `<details>` + panel `absolute` di dalam tabel. Tabel-tabel
 * itu dibungkus `overflow-x-auto`, yang ikut memotong arah vertikal: panel di
 * baris terbawah terpotong dan tombol Simpan-nya tidak terlihat. Panel juga
 * tetap terbuka setelah disimpan. Di sini panel tampil `fixed` di tengah
 * layar (tidak bisa terpotong wadah apa pun), tertutup sendiri setelah form
 * di dalamnya dikirim, dan bisa ditutup dengan Esc atau klik di luar.
 *
 * Isinya tetap ter-mount saat tertutup supaya server action yang sedang
 * berjalan tidak ikut terputus.
 */
export function EditPopover({
  title,
  label = "Edit",
  size = "md",
  children,
}: {
  title: string;
  /** Label aksesibel untuk tombol pensil. */
  label?: string;
  size?: "sm" | "md";
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Portal ke <body> hanya setelah mount (document belum ada saat render server).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
          size === "sm" ? "h-8 w-8" : "h-9 w-9"
        )}
      >
        <Pencil className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </button>

      {mounted &&
        createPortal(
      <div className={cn("fixed inset-0 z-50", !open && "hidden")}>
        <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="absolute left-1/2 top-1/2 max-h-[85dvh] w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-5 text-left shadow-xl"
          // Tutup setelah form dikirim; aksi server tetap berjalan.
          onSubmitCapture={() => setTimeout(() => setOpen(false), 0)}
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="font-semibold">{title}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {children}
        </div>
      </div>,
          document.body
        )}
    </>
  );
}
