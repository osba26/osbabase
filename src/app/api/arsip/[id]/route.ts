import { createElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ReportDocument } from "@/lib/pdf/report-document";
import type { ReportData } from "@/lib/reports/get-report-data";
import { MONTH_NAMES } from "@/lib/utils";

export const runtime = "nodejs";
/**
 * Membuat PDF butuh beberapa detik (laporan Agustus 2026 di produksi: ~7–10 s),
 * sedangkan batas bawaan fungsi Vercel 10 detik — ekspor bisa putus di tengah.
 */
export const maxDuration = 60;

/** Unduh PDF dari snapshot arsip yang sudah dibekukan (monthly_archives.data). */
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const authClient = await createClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: archive } = await supabase
    .from("monthly_archives")
    .select("*")
    .eq("id", params.id)
    .single();

  if (!archive) {
    return NextResponse.json({ error: "Arsip tidak ditemukan" }, { status: 404 });
  }

  const data = archive.data as ReportData;
  const element = createElement(ReportDocument, { data }) as Parameters<
    typeof renderToBuffer
  >[0];
  const buffer = await renderToBuffer(element);

  const label = `${MONTH_NAMES[archive.month - 1]}-${archive.year}`;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Arsip-OSBA-${label}.pdf"`,
    },
  });
}
