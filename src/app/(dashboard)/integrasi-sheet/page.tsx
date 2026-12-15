import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser, canWriteData } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  createWorkbook,
  createAllConfigs,
  toggleWorkbook,
  regenerateToken,
  deleteWorkbook,
  savePushUrl,
  regeneratePushSecret,
  pushNow,
  saveAccessPassword,
} from "./actions";
import { appsScriptCode } from "@/lib/sheets/apps-script";
import type { Division } from "@/types/database";
import { Sheet, Trash2, Lock, LockOpen } from "lucide-react";

interface WorkbookRow {
  id: string;
  name: string;
  division_id: string | null;
  sync_token: string;
  spreadsheet_url: string | null;
  last_sync_at: string | null;
  last_sync_rows: number | null;
  access_password_hash: string | null;
  is_active: boolean;
  push_url: string | null;
  push_secret: string | null;
  last_push_at: string | null;
  last_push_ok: boolean | null;
  last_push_error: string | null;
}

export default async function IntegrasiSheetPage() {
  const profile = await requireUser();
  const supabase = createAdminClient();
  const writable = canWriteData(profile.role);

  const [{ data: configs }, { data: divisions }] = await Promise.all([
    supabase
      .from("spreadsheet_config")
      .select("*")
      .order("division_id", { nullsFirst: true })
      .order("name"),
    supabase.from("divisions").select("*").order("name"),
  ]);

  const rows = (configs ?? []) as WorkbookRow[];
  // `select("*")` tidak melempar error untuk kolom yang belum ada, jadi
  // kolom push yang hilang hanya terlihat sebagai key yang absen. Dipakai
  // untuk memberi tahu admin bahwa migrasi 0007 belum dijalankan, alih-alih
  // membiarkan tombol Simpan tampak berhasil padahal tidak menyimpan apa pun.
  const pushColumnMissing = rows.length > 0 && !("push_url" in rows[0]);
  const divList = (divisions ?? []) as Division[];
  const divName = new Map(divList.map((d) => [d.id, d.name]));

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://[URL-APLIKASI-ANDA]";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex min-w-0 items-center gap-2 break-words text-2xl font-semibold tracking-tight sm:text-3xl">
            <Sheet className="h-6 w-6 shrink-0" /> Integrasi Spreadsheet
          </h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            1 file per divisi, tiap modul jadi tab. Setiap CRUD di web langsung
            didorong ke spreadsheet; tarik terjadwal tetap tersedia sebagai cadangan.
          </p>
        </div>
        {writable && (
          <form action={createAllConfigs}>
            <Button type="submit" variant="outline" size="sm">
              ✨ Buat {11 - rows.length > 0 ? 11 - rows.length : 0} config otomatis
            </Button>
          </form>
        )}
      </div>

      {pushColumnMissing && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-4 text-sm">
            <p className="font-semibold text-yellow-700">
              Push instan belum aktif: kolom database belum dibuat.
            </p>
            <p className="mt-1 text-yellow-700">
              Jalankan migrasi{" "}
              <code className="font-mono">supabase/migrations/0007_sheet_push.sql</code> di
              Supabase Dashboard &rarr; SQL Editor, lalu muat ulang halaman ini. Sinkronisasi
              tarik tetap berjalan normal sampai itu dilakukan.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {writable && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daftarkan Workbook</CardTitle>
            </CardHeader>
            <CardContent>
              <form action={createWorkbook} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nama file</Label>
                  <Input id="name" name="name" placeholder="mis. Divisi Ibadah" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="division_id">Cakupan</Label>
                  <Select id="division_id" name="division_id" defaultValue="">
                    <option value="">Umum (Keuangan + Santri)</option>
                    {divList.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </Select>
                  <p className="text-xs text-[hsl(var(--muted-foreground))]">
                    Divisi → 6 tab (pelanggaran kelas &amp; anggota, program, inventaris, anggota,
                    kinerja). Umum → 2 tab (keuangan, santri).
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="spreadsheet_url">URL Spreadsheet (catatan, opsional)</Label>
                  <Input id="spreadsheet_url" name="spreadsheet_url" placeholder="https://docs.google.com/..." />
                </div>
                <Button type="submit" className="w-full">Daftarkan</Button>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="space-y-3">
          {rows.map((r) => {
            const label = r.division_id ? divName.get(r.division_id) ?? r.name : r.name;
            const endpoint = `${baseUrl}/api/sheets/${r.sync_token}`;
            const terkunci = Boolean(r.access_password_hash);
            const pushOn = Boolean(r.push_url);
            return (
              <Card key={r.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-medium leading-snug">{r.name}</p>
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">{label}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          r.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {r.is_active ? "Aktif" : "Nonaktif"}
                      </span>
                      {/* Status push dipisah dari status aktif: workbook bisa
                          aktif (tarik jalan) tapi push belum dipasang. */}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          !pushOn
                            ? "bg-gray-100 text-gray-600"
                            : r.last_push_ok === false
                              ? "bg-red-100 text-red-700"
                              : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {!pushOn
                          ? "Push mati"
                          : r.last_push_ok === false
                            ? "Push gagal"
                            : "Push aktif"}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                    {r.last_sync_at
                      ? `Sync terakhir: ${new Date(r.last_sync_at).toLocaleString("id-ID")} - ${r.last_sync_rows ?? 0} baris`
                      : "Belum pernah sync"}
                  </p>
                  {r.last_push_error && (
                    <p className="mt-1 break-words text-xs text-red-600">
                      Push terakhir gagal: {r.last_push_error}
                    </p>
                  )}

                  {writable && (
                    <form action={saveAccessPassword} className="mt-3 space-y-1.5">
                      <input type="hidden" name="id" value={r.id} />
                      <Label htmlFor={`pass-${r.id}`} className="flex items-center gap-1.5 text-xs">
                        {terkunci ? (
                          <Lock className="h-3.5 w-3.5 text-green-600" />
                        ) : (
                          <LockOpen className="h-3.5 w-3.5 text-[hsl(var(--muted-foreground))]" />
                        )}
                        Password Akses Spreadsheet
                      </Label>
                      <div className="flex gap-2">
                        <PasswordInput
                          id={`pass-${r.id}`}
                          name="access_password"
                          // Tanpa ini browser mengisi otomatis password LOGIN
                          // yang tersimpan, dan itulah yang ikut tersimpan
                          // saat Simpan ditekan — lalu password yang diketik
                          // di spreadsheet dianggap salah.
                          autoComplete="new-password"
                          placeholder={terkunci ? "Terpasang — isi untuk mengganti" : "Kosong = tidak dikunci"}
                          className="h-9 text-xs"
                        />
                        <SubmitButton
                          type="submit"
                          variant="outline"
                          size="sm"
                          className="h-9 shrink-0 text-xs"
                        >
                          Simpan
                        </SubmitButton>
                      </div>
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                        Kosongkan lalu Simpan untuk melepas kunci.{" "}
                        {terkunci
                          ? "Mengganti password tidak perlu menyalin ulang kode Apps Script."
                          : "Menyalakan kunci mengubah kode Apps Script — salin ulang setelahnya."}
                      </p>
                      {terkunci && (
                        <p className="rounded-lg bg-yellow-50 p-2 text-[11px] leading-snug text-yellow-700">
                          <b>Batas pengamanan ini:</b> password menghalangi akses sambil lalu, tapi
                          siapa pun yang bisa membuka file di Drive masih dapat melihat isi lama lewat
                          File &rarr; Version history. Untuk kunci yang benar-benar rapat, bagi akses
                          Drive per qism.
                        </p>
                      )}
                    </form>
                  )}

                  {writable && (
                    <form action={savePushUrl} className="mt-3 space-y-1.5">
                      <input type="hidden" name="id" value={r.id} />
                      <Label htmlFor={`push-${r.id}`} className="text-xs">
                        URL Push (Web App Apps Script)
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          id={`push-${r.id}`}
                          name="push_url"
                          defaultValue={r.push_url ?? ""}
                          placeholder="https://script.google.com/macros/s/.../exec"
                          className="h-9 text-xs"
                        />
                        <SubmitButton
                          type="submit"
                          variant="outline"
                          size="sm"
                          className="h-9 shrink-0 text-xs"
                        >
                          Simpan
                        </SubmitButton>
                      </div>
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                        Kosongkan untuk mematikan push instan pada file ini.
                      </p>
                    </form>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <details className="relative">
                      <summary className="inline-flex h-8 cursor-pointer list-none items-center rounded-full border border-border bg-card px-3 text-xs font-semibold hover:bg-muted">
                        &lt;/&gt; Apps Script
                      </summary>
                      {/* Lebar mengikuti layar (maks 28rem): lebar tetap
                          sebelumnya meluber keluar layar HP. */}
                      <div className="absolute left-0 z-10 mt-1 w-[min(28rem,calc(100vw-2.5rem))] rounded-2xl border border-border bg-card p-3 shadow-lg">
                        <ol className="mb-2 list-decimal space-y-1 pl-4 text-xs text-muted-foreground">
                          <li>Google Sheet &rarr; Extensions &rarr; Apps Script &rarr; tempel kode ini.</li>
                          <li>
                            Jalankan <code>syncFromOSBA</code> sekali untuk otorisasi.
                          </li>
                          <li>
                            Deploy &rarr; New deployment &rarr; <b>Web app</b>, Execute as <b>Me</b>,
                            Who has access <b>Anyone</b>.
                          </li>
                          <li>Salin URL deployment ke kolom &quot;URL Push&quot; di atas.</li>
                          <li>
                            <b>Setiap kali kode diganti</b> (Secret Baru, kunci dinyalakan/dimatikan):
                            Deploy &rarr; Manage deployments &rarr; Edit &rarr; Version <b>New version</b>
                            &rarr; Deploy. Tanpa ini push tetap memakai kode lama.
                          </li>
                        </ol>
                        <textarea
                          readOnly
                          aria-label="Kode Apps Script"
                          rows={12}
                          wrap="off"
                          className="block w-full resize-none rounded-xl border border-border bg-muted/40 p-2 font-mono text-[10px] text-foreground"
                          defaultValue={appsScriptCode(endpoint, r.push_secret ?? "", terkunci)}
                        />
                      </div>
                    </details>

                    <a href={endpoint} target="_blank" rel="noopener noreferrer">
                      <Button type="button" variant="outline" size="sm" className="h-8 text-xs">
                        Health Check
                      </Button>
                    </a>

                    {writable && (
                      <>
                        {pushOn && (
                          <form action={pushNow}>
                            <input type="hidden" name="id" value={r.id} />
                            <SubmitButton
                              type="submit"
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs"
                            >
                              Kirim Sekarang
                            </SubmitButton>
                          </form>
                        )}
                        <form action={toggleWorkbook}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="active" value={String(r.is_active)} />
                          <Button type="submit" variant="outline" size="sm" className="h-8 text-xs">
                            {r.is_active ? "Nonaktifkan" : "Aktifkan"}
                          </Button>
                        </form>
                        <form action={regenerateToken}>
                          <input type="hidden" name="id" value={r.id} />
                          <Button type="submit" variant="outline" size="sm" className="h-8 text-xs">
                            Token Baru
                          </Button>
                        </form>
                        <form action={regeneratePushSecret}>
                          <input type="hidden" name="id" value={r.id} />
                          <Button type="submit" variant="outline" size="sm" className="h-8 text-xs">
                            Secret Baru
                          </Button>
                        </form>
                        <form action={deleteWorkbook}>
                          <input type="hidden" name="id" value={r.id} />
                          <SubmitButton variant="ghost" size="sm" className="h-8" confirm="Hapus workbook ini? Spreadsheet yang tersambung tidak akan menerima data lagi." aria-label="Hapus">
                            <Trash2 className="h-3.5 w-3.5 text-red-500" />
                          </SubmitButton>
                        </form>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {rows.length === 0 && (
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              Belum ada workbook terdaftar
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
