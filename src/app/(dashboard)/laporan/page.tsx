import { requireUser } from "@/lib/auth";
import { getPeriod } from "@/lib/period";
import { LaporanForm } from "./laporan-form";

export default async function LaporanPage() {
  await requireUser();
  // Bawaan formulir = periode yang terakhir dipilih di halaman lain.
  const { month, year } = getPeriod({});

  return (
    <div className="space-y-6">
      <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Laporan</h1>
      <LaporanForm defaultMonth={month} defaultYear={year} />
    </div>
  );
}
