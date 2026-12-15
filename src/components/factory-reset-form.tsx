"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { AlertTriangle } from "lucide-react";

/**
 * Gerbang konfirmasi untuk Reset Pabrik: tombol tetap nonaktif sampai
 * pengguna mengetik ulang kalimat konfirmasi PERSIS sama. Ini cuma lapisan
 * UX — pengecekan yang sebenarnya tetap dilakukan lagi di server action
 * (factoryReset), karena klien selalu bisa dilewati.
 */
export function FactoryResetForm({
  phrase,
  action,
}: {
  phrase: string;
  action: (formData: FormData) => void;
}) {
  const [typed, setTyped] = useState("");
  const matches = typed.trim() === phrase;

  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        if (!matches) {
          e.preventDefault();
          return;
        }
        if (
          !window.confirm(
            "Ini akan MENGHAPUS PERMANEN semua santri, anggota divisi, kinerja, pelanggaran, program kerja, inventaris, keuangan, dan arsip. Tidak bisa dibatalkan. Lanjutkan?"
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      <label htmlFor="factory-reset-confirm" className="block text-sm">
        Ketik <span className="font-mono font-bold text-red-700">{phrase}</span> untuk mengaktifkan tombol:
      </label>
      <Input
        id="factory-reset-confirm"
        name="confirm"
        autoComplete="off"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={phrase}
        className="border-red-300 focus-visible:ring-red-500"
      />
      <SubmitButton
        variant="destructive"
        disabled={!matches}
        pendingText="Menghapus semua data…"
      >
        <AlertTriangle className="mr-1.5 h-4 w-4" />
        Hapus Semua Data Sekarang
      </SubmitButton>
    </form>
  );
}
