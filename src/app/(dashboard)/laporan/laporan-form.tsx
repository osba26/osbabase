"use client";

import { useEffect, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MONTH_NAMES } from "@/lib/utils";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; url: string; filename: string }
  | { kind: "error"; message: string };

/**
 * Form generate laporan bulanan.
 *
 * Dulu tombolnya memanggil `window.open(url, "_blank")`. Di banyak browser
 * (pemblokir pop-up, browser bawaan WhatsApp/Instagram, aplikasi yang
 * di-"Add to Home Screen") tab baru itu ditolak diam-diam, sehingga klik
 * terlihat tidak melakukan apa-apa; ditambah server butuh 3–10 detik tanpa
 * tanda proses apa pun. Sekarang PDF diambil di halaman ini (ada status
 * loading dan pesan error), lalu diunduh lewat tautan biasa.
 */
export function LaporanForm({
  defaultMonth,
  defaultYear,
}: {
  defaultMonth: number;
  defaultYear: number;
}) {
  const [month, setMonth] = useState(defaultMonth);
  const [year, setYear] = useState(defaultYear);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const blobUrl = useRef<string | null>(null);

  const years = Array.from({ length: 7 }, (_, i) => defaultYear - 3 + i);

  const releaseBlob = () => {
    if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    blobUrl.current = null;
  };
  useEffect(() => releaseBlob, []);

  const handleGenerate = async () => {
    releaseBlob();
    setStatus({ kind: "loading" });
    try {
      const res = await fetch(`/api/laporan?bulan=${month}&tahun=${year}`, {
        cache: "no-store",
      });
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok || !type.includes("application/pdf")) {
        let message = `Server mengembalikan status ${res.status}.`;
        if (res.status === 401) {
          message = "Sesi login sudah habis. Muat ulang halaman lalu masuk kembali.";
        } else if (res.status === 504) {
          message = "Server terlalu lama membuat PDF. Coba lagi beberapa saat lagi.";
        } else if (type.includes("application/json")) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          if (body?.error) message = body.error;
        }
        setStatus({ kind: "error", message });
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      blobUrl.current = url;
      const filename = `Laporan-OSBA-${MONTH_NAMES[month - 1]}-${year}.pdf`;
      setStatus({ kind: "done", url, filename });

      // Unduh otomatis. Tautan dengan atribut download tidak dianggap pop-up.
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setStatus({
        kind: "error",
        message: "Gagal menghubungi server. Periksa koneksi internet lalu coba lagi.",
      });
    }
  };

  const loading = status.kind === "loading";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Generate Laporan Bulanan (PDF)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="bulan">Bulan</Label>
            <Select
              id="bulan"
              value={month}
              disabled={loading}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {MONTH_NAMES.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tahun">Tahun</Label>
            <Select
              id="tahun"
              value={year}
              disabled={loading}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <Button onClick={handleGenerate} disabled={loading}>
          {loading ? "Membuat PDF…" : "Generate PDF"}
        </Button>

        <div aria-live="polite" className="text-sm">
          {loading && (
            <p className="text-[hsl(var(--muted-foreground))]">
              Sedang menyusun laporan {MONTH_NAMES[month - 1]} {year}. Biasanya 5–10 detik.
            </p>
          )}
          {status.kind === "done" && (
            <div className="flex flex-wrap items-center gap-3">
              <span>PDF siap dan sedang diunduh.</span>
              <a
                href={status.url}
                target="_blank"
                rel="noopener"
                className="font-semibold text-[hsl(var(--primary))] underline"
              >
                Buka PDF
              </a>
              <a
                href={status.url}
                download={status.filename}
                className="font-semibold text-[hsl(var(--primary))] underline"
              >
                Unduh lagi
              </a>
            </div>
          )}
          {status.kind === "error" && (
            <p role="alert" className="text-red-500">
              {status.message}
            </p>
          )}
        </div>

        <p className="text-xs text-[hsl(var(--muted-foreground))]">
          Laporan berisi sampul, ringkasan umum, rincian per divisi, dan buku kas
          untuk periode yang dipilih.
        </p>
      </CardContent>
    </Card>
  );
}
