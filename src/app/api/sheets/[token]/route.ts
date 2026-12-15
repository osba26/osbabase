import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildSheetPayload, countRows, latestPeriod } from "@/lib/sheets/payload";
import { verifyPassword } from "@/lib/sheets/password";
import { currentPeriod } from "@/lib/utils";

export const runtime = "nodejs";

interface ConfigRow {
  id: string;
  division_id: string | null;
  access_password_hash: string | null;
}

async function ambilConfig(token: string) {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("spreadsheet_config")
    .select("*")
    .eq("sync_token", token)
    .eq("is_active", true)
    .single();
  return { supabase, config: (data ?? null) as ConfigRow | null };
}

/** Periode yang diminta, atau — bila tidak ada — bulan terakhir yang berisi
 *  data (lihat `latestPeriod`), supaya tarikan rutin tidak mengosongkan sheet. */
async function periode(
  request: NextRequest,
  supabase: ReturnType<typeof createAdminClient>,
  divisionId: string | null
) {
  const { searchParams } = request.nextUrl;
  const month = Number(searchParams.get("bulan"));
  const year = Number(searchParams.get("tahun"));
  if (month >= 1 && month <= 12 && year >= 2000) return { month, year };
  return latestPeriod(supabase, divisionId, currentPeriod());
}

async function kirimPayload(
  supabase: ReturnType<typeof createAdminClient>,
  config: ConfigRow,
  month: number,
  year: number
) {
  const payload = await buildSheetPayload(supabase, config.division_id, month, year);
  await supabase
    .from("spreadsheet_config")
    .update({ last_sync_at: new Date().toISOString(), last_sync_rows: countRows(payload) })
    .eq("id", config.id);
  return NextResponse.json({ period: { month, year }, ...payload });
}

/**
 * Arah TARIK tanpa password — untuk workbook yang tidak dikunci.
 *
 * Kalau workbook punya password, permintaan ini DITOLAK: data hanya boleh
 * keluar lewat POST yang menyertakan password. Kalau GET tetap dilayani,
 * mengunci spreadsheet jadi percuma — siapa pun yang tahu URL token-nya bisa
 * menarik seluruh isinya dari peramban.
 */
export async function GET(request: NextRequest, { params }: { params: { token: string } }) {
  const { supabase, config } = await ambilConfig(params.token);
  if (!config) {
    return NextResponse.json({ error: "Token tidak valid atau nonaktif" }, { status: 401 });
  }

  if (config.access_password_hash) {
    return NextResponse.json(
      {
        error: "terkunci",
        message:
          "Workbook ini dikunci password. Buka lewat menu OSBA Sync > Buka Kunci Data di spreadsheet.",
      },
      { status: 401 }
    );
  }

  const { month, year } = await periode(request, supabase, config.division_id);
  return kirimPayload(supabase, config, month, year);
}

/**
 * Arah TARIK dengan password — dipanggil Apps Script saat pengguna menekan
 * "Buka Kunci Data".
 *
 * Password dikirim di BODY, bukan query string: query string ikut tercatat
 * di log akses Vercel, jadi menaruhnya di URL sama saja menuliskan password
 * ke berkas log.
 */
export async function POST(request: NextRequest, { params }: { params: { token: string } }) {
  const { supabase, config } = await ambilConfig(params.token);
  if (!config) {
    return NextResponse.json({ error: "Token tidak valid atau nonaktif" }, { status: 401 });
  }

  let password = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    // Body bukan JSON — diperlakukan sama seperti password kosong.
  }

  if (config.access_password_hash && !verifyPassword(password, config.access_password_hash)) {
    return NextResponse.json({ error: "Password salah" }, { status: 403 });
  }

  const { month, year } = await periode(request, supabase, config.division_id);
  return kirimPayload(supabase, config, month, year);
}
