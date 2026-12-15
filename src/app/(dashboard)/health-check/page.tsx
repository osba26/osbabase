import { requireRole } from "@/lib/auth";
import { runHealthChecks } from "@/lib/health-checks";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";

export default async function HealthCheckPage() {
  await requireRole(["super_admin"]);
  const checks = await runHealthChecks();

  const statusIcon = {
    ok: <CheckCircle2 className="h-5 w-5 text-green-600" />,
    warning: <AlertTriangle className="h-5 w-5 text-yellow-600" />,
    error: <XCircle className="h-5 w-5 text-red-600" />,
  };

  const statusBg = {
    ok: "bg-green-50 border-green-200",
    warning: "bg-yellow-50 border-yellow-200",
    error: "bg-red-50 border-red-200",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Health Check</h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          Dicek juga otomatis setiap hari lewat cron dan tercatat di Audit Log.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {checks.map((check) => (
          <Card key={check.name} className={`border ${statusBg[check.status]}`}>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                {statusIcon[check.status]}
                <CardTitle className="text-base">{check.name}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {check.message}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
