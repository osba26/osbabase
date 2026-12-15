import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildSheetPayload, countRows } from "@/lib/sheets/payload";

/** Batas waktu satu panggilan ke Apps Script. Web App yang lama tidak
 *  dipanggil butuh waktu "bangun" (cold start) plus menulis 6 tab; 4 detik
 *  terbukti terlalu pendek ("Tidak ada jawaban dalam 4s"). */
const TIMEOUT_MS = 9000;

/**
 * Batas waktu SELURUH proses push, termasuk membangun payload dan mencatat
 * hasilnya. Ini pengaman terhadap batas durasi fungsi serverless: tanpa ini,
 * push yang lambat membuat server action melewati batas platform dan pengguna
 * mendapat "Application error: a server-side exception" padahal datanya sudah
 * tersimpan. Harus tetap di bawah batas fungsi (lihat `maxDuration`).
 */
const BUDGET_MS = 10000;

/** Berhenti menunggu setelah `BUDGET_MS`, tanpa melempar error. */
function withBudget(work: Promise<void>): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      console.warn(`[sheets] push melewati ${BUDGET_MS}ms, dilepas di latar`);
      resolve();
    }, BUDGET_MS);
    work
      .catch((err) => console.error("[sheets] push gagal:", err))
      .finally(() => {
        clearTimeout(timer);
        resolve();
      });
  });
}

export interface PushTarget {
  /** `null` = workbook cakupan "Umum" (keuangan + santri). */
  divisionId: string | null;
  month: number;
  year: number;
}

interface ConfigRow {
  id: string;
  name: string;
  division_id: string | null;
  push_url: string | null;
  push_secret: string | null;
}

/**
 * Dorong isi terbaru satu workbook ke Google Sheet-nya.
 *
 * Dipanggil di akhir setiap server action yang mengubah data, sehingga
 * spreadsheet berubah pada saat CRUD terjadi — tidak menunggu trigger waktu
 * Apps Script. Endpoint tarik `/api/sheets/[token]` tetap ada sebagai jaring
 * pengaman (refresh manual / harian).
 *
 * Sengaja TIDAK pernah melempar error: gagal mengirim ke Google tidak boleh
 * membatalkan simpan yang sudah berhasil di database. Kegagalan dicatat di
 * `last_push_error` dan ditampilkan di halaman Integrasi Spreadsheet.
 */
export async function pushSheets(target: PushTarget): Promise<void> {
  return withBudget(pushSheetsInner(target));
}

async function pushSheetsInner(target: PushTarget): Promise<void> {
  try {
    const supabase = createAdminClient();

    let query = supabase
      .from("spreadsheet_config")
      .select("id, name, division_id, push_url, push_secret")
      .eq("is_active", true)
      .not("push_url", "is", null);

    query =
      target.divisionId === null
        ? query.is("division_id", null)
        : query.eq("division_id", target.divisionId);

    const { data: rowsFound } = await query;
    const configs = (rowsFound ?? []) as ConfigRow[];
    if (configs.length === 0) return;

    // Semua workbook dengan cakupan sama memakai payload yang sama, jadi
    // datanya dibangun sekali saja lalu dikirim paralel.
    const payload = await buildSheetPayload(
      supabase,
      target.divisionId,
      target.month,
      target.year
    );
    const rows = countRows(payload);
    const sheetData = { period: { month: target.month, year: target.year }, ...payload };

    await Promise.all(
      configs.map(async (config) => {
        const result = await postToAppsScript(config, sheetData);
        await supabase
          .from("spreadsheet_config")
          .update({
            last_push_at: new Date().toISOString(),
            last_push_ok: result.ok,
            last_push_error: result.error,
            // Push yang berhasil juga menyegarkan penanda sync, supaya UI
            // tidak terus menampilkan "belum pernah sync" padahal sheet-nya
            // sudah terisi lewat push.
            ...(result.ok
              ? { last_sync_at: new Date().toISOString(), last_sync_rows: rows }
              : {}),
          })
          .eq("id", config.id);
      })
    );
  } catch (err) {
    // Termasuk kalau tabel/kolom push belum ada (migrasi 0007 belum jalan).
    console.error("[sheets] push gagal:", err);
  }
}

async function postToAppsScript(
  config: ConfigRow,
  data: unknown
): Promise<{ ok: boolean; error: string | null }> {
  try {
    const res = await fetch(config.push_url as string, {
      method: "POST",
      // Apps Script membaca e.postData.contents apa pun tipenya; text/plain
      // menghindari preflight/penolakan yang kadang terjadi pada application/json.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ secret: config.push_secret, data }),
      // Web App Apps Script selalu membalas 302 ke script.googleusercontent.com.
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      // 401/403 berarti Google menolak SEBELUM skrip dijalankan: deployment
      // Web App masih menuntut login. Status mentahnya tidak menolong
      // pengguna, jadi penyebab yang hampir selalu benar disebut langsung.
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error:
            `HTTP ${res.status}: deployment Apps Script masih menuntut login. ` +
            "Deploy > Manage deployments > Edit > Who has access = Anyone " +
            "(bukan \"Anyone with Google Account\"), pilih New version, lalu Deploy.",
        };
      }
      return { ok: false, error: `HTTP ${res.status} dari Apps Script` };
    }

    const text = (await res.text()).trim();
    // Apps Script yang menolak secret menjawab 200 dengan badan "unauthorized",
    // jadi status HTTP saja tidak cukup untuk menyimpulkan berhasil.
    const lower = text.toLowerCase();
    // Spreadsheet sedang terkunci: bukan kegagalan. Isi tab memang sengaja
    // dibiarkan kosong sampai ada yang memasukkan password, dan data terbaru
    // akan ditarik segar saat itu.
    if (lower === "locked") {
      return { ok: false, error: "Spreadsheet terkunci — data menyusul saat dibuka dengan password" };
    }
    if (lower.includes("unauthorized")) {
      return {
        ok: false,
        // Web App menjalankan versi yang DI-DEPLOY, bukan kode terakhir yang
        // disimpan di editor — menempel kode baru saja tidak cukup.
        error:
          "Secret ditolak Apps Script. Salin ulang kode dari tombol </> Apps Script, " +
          "simpan, lalu Deploy > Manage deployments > Edit > Version: New version > Deploy.",
      };
    }
    // Apps Script menolak karena push lain sedang menulis: tidak ada yang
    // ditulis, jadi jangan dicatat sebagai berhasil.
    if (lower === "busy") {
      return { ok: false, error: "Apps Script sedang memproses push lain — tekan Kirim Sekarang lagi" };
    }
    // Kalau akses deployment salah, Google kadang membalas 200 berisi halaman
    // login HTML, bukan 401. Tanpa cek ini push itu terhitung berhasil padahal
    // tidak satu baris pun sampai ke spreadsheet.
    if (lower.includes("<!doctype html") || lower.includes("accounts.google.com")) {
      return {
        ok: false,
        error:
          "Dibalas halaman login Google, bukan skrip. Setel Who has access = Anyone " +
          "pada deployment, pilih New version, lalu Deploy.",
      };
    }
    if (lower.startsWith("error:")) {
      return { ok: false, error: `Apps Script: ${text.slice(0, 250)}` };
    }
    return { ok: true, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: msg.includes("timed out") || msg.includes("abort")
        ? `Tidak ada jawaban dalam ${TIMEOUT_MS / 1000}s`
        : msg.slice(0, 300),
    };
  }
}

/**
 * Dorong beberapa workbook sekaligus — dipakai aksi "salin ke bulan
 * berikutnya" yang menyentuh banyak divisi dalam satu tekan. Target kembar
 * disatukan supaya satu workbook tidak dipanggil dua kali.
 */
export async function pushSheetsBatch(targets: PushTarget[]): Promise<void> {
  const unique = new Map<string, PushTarget>();
  targets.forEach((t) => unique.set(`${t.divisionId ?? "umum"}|${t.month}|${t.year}`, t));
  await Promise.all(Array.from(unique.values()).map(pushSheets));
}
