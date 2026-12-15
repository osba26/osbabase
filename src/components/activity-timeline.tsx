import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/utils";
import type { AuditLog } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Pencil, Trash2 } from "lucide-react";

// Tabel yang dicatat trigger audit (supabase/migrations/0001_init.sql).
const tableLabels: Record<string, string> = {
  santri: "santri",
  division_members: "anggota divisi",
  member_performance: "kinerja anggota",
  class_violations: "pelanggaran kelas",
  work_programs: "program kerja",
  inventory_items: "inventaris",
  finance_transactions: "keuangan",
};

const actionConfig = {
  INSERT: { icon: Plus, color: "text-green-600", bg: "bg-green-50", label: "Menambah" },
  UPDATE: { icon: Pencil, color: "text-blue-600", bg: "bg-blue-50", label: "Mengubah" },
  DELETE: { icon: Trash2, color: "text-red-600", bg: "bg-red-50", label: "Menghapus" },
} as const;

export function ActivityTimeline({ logs }: { logs: AuditLog[] }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Aktivitas Terbaru</CardTitle>
      </CardHeader>
      <CardContent>
        {logs.length === 0 ? (
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            Belum ada aktivitas
          </p>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => {
              const config = actionConfig[log.action as keyof typeof actionConfig] ?? actionConfig.UPDATE;
              const Icon = config.icon;
              const tableName = tableLabels[log.table_name] ?? log.table_name;

              return (
                <div key={log.id} className="flex items-start gap-3">
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                      config.bg
                    )}
                  >
                    <Icon className={cn("h-3.5 w-3.5", config.color)} />
                  </div>
                  <div className="min-w-0 flex-1 break-words text-sm leading-snug">
                    <span className="font-medium">{config.label}</span>{" "}
                    <span className="text-[hsl(var(--muted-foreground))]">
                      data {tableName}
                    </span>
                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                      {timeAgo(log.created_at)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
