import { NextRequest, NextResponse } from "next/server";
import { runHealthChecks, logHealthCheckRun } from "@/lib/health-checks";

export const runtime = "nodejs";

/**
 * Dipanggil Vercel Cron setiap hari (lihat vercel.json).
 * Vercel otomatis mengirim header "Authorization: Bearer <CRON_SECRET>"
 * kalau env CRON_SECRET diset di project settings.
 */
export async function GET(request: NextRequest) {
  // Gagal-tertutup: tanpa CRON_SECRET endpoint ini dulu terbuka untuk siapa
  // saja (siapa pun bisa memicu cek dan menulis Audit Log berulang-ulang).
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const checks = await runHealthChecks();
  await logHealthCheckRun(checks);

  return NextResponse.json({
    ok: true,
    ranAt: new Date().toISOString(),
    summary: {
      ok: checks.filter((c) => c.status === "ok").length,
      warning: checks.filter((c) => c.status === "warning").length,
      error: checks.filter((c) => c.status === "error").length,
    },
  });
}
