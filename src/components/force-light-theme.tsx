"use client";

import { useEffect } from "react";

/**
 * Memaksa halaman ini selalu tampil mode cerah, apa pun tema yang dipilih
 * pengguna. Dipakai di halaman login: di sana belum ada sidebar/konten yang
 * perlu hemat mata, dan panel merek krem–biru memang dirancang terang.
 *
 * Pilihan tema pengguna di localStorage tidak diubah — class `dark` hanya
 * dilepas selama halaman ini hidup, lalu dipasang kembali saat ditinggalkan
 * supaya dashboard tetap gelap bagi yang memilihnya.
 */
export function ForceLightTheme() {
  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains("dark");
    root.classList.remove("dark");
    return () => {
      if (wasDark) root.classList.add("dark");
    };
  }, []);

  return null;
}
