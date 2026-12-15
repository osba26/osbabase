import { createElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { getReportData } from "@/lib/reports/get-report-data";
import { ReportDocument } from "@/lib/pdf/report-document";
import { MONTH_NAMES } from "@/lib/utils";

export const runtime = "nodejs";
/**
 * Membuat PDF butuh beberapa detik (laporan Agustus 2026 di produksi: ~7–10 s),
 * sedangkan batas bawaan fungsi Vercel 10 detik — ekspor bisa putus di tengah.
 */
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const month = Number(searchParams.get("bulan"));
  const year = Number(searchParams.get("tahun"));

  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year)) {
    return NextResponse.json({ error: "Parameter bulan/tahun tidak valid" }, { status: 400 });
  }

  let buffer: Buffer;
  try {
    const data = await getReportData(month, year);
    // createElement dipakai (bukan JSX) agar file ini tetap valid sebagai .ts.
    // Cast diperlukan karena ReportDocument mengembalikan <Document>, sementara
    // signature renderToBuffer meminta ReactElement<DocumentProps> secara literal.
    const element = createElement(ReportDocument, { data }) as Parameters<
      typeof renderToBuffer
    >[0];
    buffer = await renderToBuffer(element);
  } catch (e) {
    // Tanpa ini kegagalan muncul sebagai halaman 500 kosong; form Laporan
    // menampilkan pesan ini kepada pengguna.
    console.error("[api/laporan] gagal membuat PDF", e);
    return NextResponse.json(
      { error: "Gagal membuat PDF laporan. Coba lagi; bila terus gagal, hubungi admin." },
      { status: 500 }
    );
  }

  const label = `${MONTH_NAMES[month - 1]}-${year}`;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Laporan-OSBA-${label}.pdf"`,
    },
  });
}
