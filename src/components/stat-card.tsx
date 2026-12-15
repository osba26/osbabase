import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  hint?: string;
  /**
   * Nada keterangan: "up" = perlu perhatian (merah), "down" = baik (hijau).
   * Nama lama dipertahankan agar pemanggil yang sudah ada tidak berubah.
   */
  trend?: "up" | "down" | "neutral";
  className?: string;
  /** Kelas tambahan untuk angka, mis. warna merah/hijau atau ukuran lebih kecil. */
  valueClassName?: string;
}

export function StatCard({ title, value, hint, trend, className, valueClassName }: StatCardProps) {
  return (
    <Card className={className}>
      <CardContent className="flex h-full flex-col p-5">
        <p className="text-[13px] font-medium leading-snug text-muted-foreground">{title}</p>
        {/* Angka rupiah memakai spasi tak-terputus ("Rp 12.345"), jadi tidak
            bisa dilipat di spasi. [overflow-wrap:anywhere] memastikan angka
            yang sangat panjang tetap terlipat di dalam kartu, bukan meluber. */}
        <p
          className={cn(
            "tabular mt-2 text-2xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]",
            valueClassName
          )}
        >
          {value}
        </p>
        {hint && (
          <span
            className={cn(
              "mt-3 inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
              trend === "up" && "bg-red-100 text-red-700",
              trend === "down" && "bg-green-100 text-green-700",
              (!trend || trend === "neutral") && "bg-muted text-muted-foreground"
            )}
          >
            <span
              aria-hidden
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                trend === "up" && "bg-red-500",
                trend === "down" && "bg-green-500",
                (!trend || trend === "neutral") && "bg-muted-foreground/60"
              )}
            />
            <span className="truncate">{hint}</span>
          </span>
        )}
      </CardContent>
    </Card>
  );
}
