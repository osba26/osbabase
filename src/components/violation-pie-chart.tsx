"use client";

import { GenericPieChart } from "@/components/generic-pie-chart";

interface CategoryData {
  name: string;
  value: number;
}

/** Dipertahankan sebagai pembungkus supaya pemanggil lama (dashboard) tidak berubah. */
export function ViolationPieChart({ data }: { data: CategoryData[] }) {
  return (
    <GenericPieChart
      title="Pelanggaran per Kategori"
      data={data}
      emptyText="Belum ada data pelanggaran"
    />
  );
}
