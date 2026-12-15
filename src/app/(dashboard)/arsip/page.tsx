import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteData } from "@/lib/auth";
import { monthName } from "@/lib/utils";
import { getPeriod } from "@/lib/period";
import { MonthPicker } from "@/components/month-picker";
import { buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { generateArchive, deleteArchive } from "./actions";
import { Download, Trash2, Archive as ArchiveIcon } from "lucide-react";

interface ArchiveRow {
  id: string;
  type: string;
  month: number;
  year: number;
  generated_at: string;
}

export default async function ArsipPage({
  searchParams,
}: {
  searchParams: { bulan?: string; tahun?: string };
}) {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteData(profile.role);
  // Dulu selalu bulan berjalan: arsip bulan lalu tidak bisa dibuat dari sini.
  const { month, year } = getPeriod(searchParams);

  const { data: archives } = await supabase
    .from("monthly_archives")
    .select("id, type, month, year, generated_at")
    .order("year", { ascending: false })
    .order("month", { ascending: false });

  const rows = (archives ?? []) as ArchiveRow[];
  const byYear = new Map<number, ArchiveRow[]>();
  rows.forEach((r) => {
    const list = byYear.get(r.year) ?? [];
    list.push(r);
    byYear.set(r.year, list);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex min-w-0 items-center gap-2 break-words text-2xl font-semibold tracking-tight sm:text-3xl">
          <ArchiveIcon className="h-6 w-6" /> Arsip
        </h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">Rekap bulanan &amp; tahunan</p>
      </div>

      {writable && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Generate Arsip</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <MonthPicker month={month} year={year} />
            <form action={generateArchive}>
              <input type="hidden" name="month" value={month} />
              <input type="hidden" name="year" value={year} />
              <SubmitButton pendingText="Membuat arsip… (±10 detik)">Generate Arsip {monthName(month)} {year}</SubmitButton>
            </form>
          </CardContent>
        </Card>
      )}

      {Array.from(byYear.entries()).map(([y, list]) => (
        <div key={y} className="space-y-3">
          <h2 className="text-lg font-semibold">{y}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((a) => (
              <Card key={a.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium">{monthName(a.month)} {a.year}</p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                      {a.type} · {new Date(a.generated_at).toLocaleDateString("id-ID")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <a
                      href={`/api/arsip/${a.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Unduh PDF ${monthName(a.month)} ${a.year}`}
                      title="Unduh PDF"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      <Download className="h-4 w-4" />
                    </a>
                    {profile.role === "super_admin" && (
                      <form action={deleteArchive}>
                        <input type="hidden" name="id" value={a.id} />
                        <SubmitButton variant="ghost" size="sm" confirm="Hapus arsip bulan ini secara permanen? Tindakan ini tidak bisa dibatalkan." aria-label="Hapus">
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}

      {rows.length === 0 && (
        <p className="text-sm text-[hsl(var(--muted-foreground))]">Belum ada arsip yang dibuat</p>
      )}
    </div>
  );
}
