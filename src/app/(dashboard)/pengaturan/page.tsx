import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/submit-button";
import { FactoryResetForm } from "@/components/factory-reset-form";
import { isDefaultText, FACTORY_RESET_PHRASE } from "@/lib/report-defaults";
import { RotateCcw, AlertOctagon, Download } from "lucide-react";
import {
  createAccount,
  updateAccountRole,
  deleteAccount,
  saveText,
  resetText,
  resetAllTexts,
  saveDivisionCriteria,
  factoryReset,
} from "./actions";
import type { AppText, Division, UserRole } from "@/types/database";

const ROLES: UserRole[] = ["super_admin", "admin", "kesantrian"];
const roleLabels: Record<UserRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  kesantrian: "Kesantrian",
};

/** Teks laporan yang bisa diedit; urutannya mengikuti susunan di PDF. */
const TEXT_FIELDS: { key: string; label: string; hint: string; rows: number }[] = [
  { key: "laporan_salam", label: "Salam Pembuka", hint: "Muncul di awal Bab 1 Pendahuluan", rows: 2 },
  { key: "laporan_prakata", label: "Prakata (Bab 1 Pendahuluan)", hint: "Paragraf pembuka laporan", rows: 8 },
  { key: "laporan_penutup", label: "Penutup (Bab 3)", hint: "Paragraf penutup laporan", rows: 4 },
  { key: "laporan_ttd_1", label: "Tanda Tangan 1 (baris 1 kiri)", hint: "mis. Ketua OSBA", rows: 1 },
  { key: "laporan_ttd_2", label: "Tanda Tangan 2 (baris 1 kanan)", hint: "mis. Wakil Ketua OSBA", rows: 1 },
  { key: "laporan_ttd_3", label: "Tanda Tangan 3 (baris 2 kiri)", hint: "mis. Sekretaris I", rows: 1 },
  { key: "laporan_ttd_4", label: "Tanda Tangan 4 (baris 2 kanan)", hint: "mis. Sekretaris II", rows: 1 },
  {
    key: "laporan_catatan_osba",
    label: "Catatan dari OSBA",
    hint: "Kosongkan untuk menyisakan ruang tulis tangan di PDF",
    rows: 3,
  },
  {
    key: "laporan_catatan_pembina",
    label: "Catatan dan Saran dari Pembina OSBA",
    hint: "Kosongkan untuk menyisakan ruang tulis tangan di PDF",
    rows: 3,
  },
];

export default async function PengaturanPage() {
  const actor = await requireRole(["super_admin"]);
  const supabase = createAdminClient();

  const [{ data: profiles }, { data: authList }, { data: texts }, { data: divisions }] =
    await Promise.all([
      supabase.from("users").select("*").order("created_at", { ascending: false }),
      supabase.auth.admin.listUsers({ perPage: 200 }),
      supabase.from("app_texts").select("*"),
      supabase.from("divisions").select("*").order("name"),
    ]);

  const emailById = new Map((authList?.users ?? []).map((u) => [u.id, u.email ?? "-"]));
  const rows = (profiles ?? []) as {
    id: string;
    full_name: string;
    role: UserRole;
    created_at: string;
  }[];
  const textMap = new Map(((texts ?? []) as AppText[]).map((t) => [t.key, t.value]));
  const divList = (divisions ?? []) as Division[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">Pengaturan</h1>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          Manajemen akun pengguna &amp; teks laporan
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tambah Akun</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createAccount} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="identifier">Email atau Username</Label>
                <Input
                  id="identifier"
                  name="identifier"
                  placeholder="email@contoh.com atau username"
                  required
                />
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  Tanpa "@" akan dijadikan username (login pakai username saja, tanpa email asli).
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="full_name">Nama Lengkap</Label>
                <Input id="full_name" name="full_name" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <PasswordInput id="password" name="password" minLength={6} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Select id="role" name="role" defaultValue="kesantrian" required>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{roleLabels[r]}</option>
                  ))}
                </Select>
              </div>
              <Button type="submit" className="w-full">Buat Akun</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daftar Akun ({rows.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {rows.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-[hsl(var(--border))] pb-3 last:border-0"
              >
                <div>
                  <p className="text-sm font-medium">{u.full_name || "(tanpa nama)"}</p>
                  <p className="text-xs text-[hsl(var(--muted-foreground))]">
                    {emailById.get(u.id) ?? "-"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <form action={updateAccountRole} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <Select name="role" defaultValue={u.role} aria-label="Peran akun" className="h-8 w-36 text-xs">
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{roleLabels[r]}</option>
                      ))}
                    </Select>
                    <Button type="submit" size="sm" variant="outline">Ubah</Button>
                  </form>
                  {u.id !== actor.id && (
                    <form action={deleteAccount}>
                      <input type="hidden" name="id" value={u.id} />
                      <Button type="submit" size="sm" variant="ghost" className="text-red-500">
                        Hapus
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            ))}
            {rows.length === 0 && (
              <p className="text-sm text-[hsl(var(--muted-foreground))]">Belum ada akun</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ---------------- Teks laporan yang masuk ke PDF ---------------- */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">Teks Laporan PDF</CardTitle>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                Teks ini muncul di laporan PDF. Ubah di sini tanpa perlu mengubah kode.
              </p>
            </div>
            <form action={resetAllTexts}>
              <SubmitButton variant="outline" size="sm" pendingText="Mereset…">
                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                Reset Semua ke Default
              </SubmitButton>
            </form>
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-2">
          {TEXT_FIELDS.map((f) => {
            const current = textMap.get(f.key) ?? "";
            const isDefault = isDefaultText(f.key, current);
            return (
              /* key ikut nilai sekarang: setelah Reset, blok ini di-mount ulang
                 sehingga kotak teksnya benar-benar menampilkan teks bawaan.
                 Tanpa ini React menyimpan isi DOM lama dan teksnya terlihat basi. */
              <div key={`${f.key}-${isDefault}-${current.length}`} className="space-y-2">
                <div>
                  <Label htmlFor={`text-${f.key}`}>{f.label}</Label>
                  <p className="text-xs text-[hsl(var(--muted-foreground))]">{f.hint}</p>
                </div>
                <form action={saveText} className="space-y-2">
                  <input type="hidden" name="key" value={f.key} />
                  {f.rows === 1 ? (
                    <Input id={`text-${f.key}`} name="value" defaultValue={current} />
                  ) : (
                    <textarea
                      id={`text-${f.key}`}
                      name="value"
                      rows={f.rows}
                      defaultValue={current}
                      className="w-full rounded-md border border-[hsl(var(--input))] bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
                    />
                  )}
                  <SubmitButton size="sm" variant="outline" pendingText="Menyimpan…">
                    Simpan
                  </SubmitButton>
                </form>
                {/* Tombol reset per field — disembunyikan kalau isinya memang sudah bawaan */}
                {!isDefault && (
                  <form action={resetText}>
                    <input type="hidden" name="key" value={f.key} />
                    <SubmitButton
                      size="sm"
                      variant="ghost"
                      pendingText="Mereset…"
                      title="Kembalikan teks ini ke nilai bawaan"
                    >
                      <RotateCcw className="mr-1 h-3.5 w-3.5" />
                      Reset ke default
                    </SubmitButton>
                  </form>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ------------- Kriteria penilaian anggota per divisi ------------- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Kriteria Penilaian Anggota per Divisi</CardTitle>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            Muncul di bagian tiap divisi pada laporan PDF (sesuai template laporan bulanan).
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          {divList.map((d) => (
            <form key={d.id} action={saveDivisionCriteria} className="space-y-2">
              <input type="hidden" name="division_id" value={d.id} />
              <Label htmlFor={`crit-${d.id}`} className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: d.color }}
                />
                {d.name}
              </Label>
              <textarea
                id={`crit-${d.id}`}
                name="criteria"
                rows={3}
                defaultValue={d.criteria ?? ""}
                placeholder="mis. Kedisiplinan, tanggung jawab, kehadiran, keaktifan"
                className="w-full rounded-md border border-[hsl(var(--input))] bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
              />
              <Button type="submit" size="sm" variant="outline">Simpan</Button>
            </form>
          ))}
        </CardContent>
      </Card>

      {/* ------------------------------------- Zona Berbahaya: Reset Pabrik */}
      <Card className="border-red-300">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-red-700">
            <AlertOctagon className="h-5 w-5" />
            Zona Berbahaya — Reset Pabrik
          </CardTitle>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            Menghapus PERMANEN seluruh data operasional dari semua bulan/tahun. Tidak bisa
            dibatalkan setelah ditekan.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md bg-red-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
                Akan dihapus
              </p>
              <ul className="mt-1 list-inside list-disc text-sm text-red-900">
                <li>Data Santri</li>
                <li>Anggota divisi &amp; kinerjanya</li>
                <li>Pelanggaran kelas &amp; anggota</li>
                <li>Batas pelanggaran &amp; minggu aturan</li>
                <li>Program kerja</li>
                <li>Inventaris</li>
                <li>Transaksi keuangan</li>
                <li>Arsip laporan beku</li>
                <li>Kriteria penilaian per divisi</li>
                <li>Teks laporan PDF (kembali ke bawaan)</li>
              </ul>
            </div>
            <div className="rounded-md bg-green-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-green-700">
                Tetap dipertahankan
              </p>
              <ul className="mt-1 list-inside list-disc text-sm text-green-900">
                <li>Akun pengguna (semua role)</li>
                <li>Daftar &amp; identitas divisi</li>
                <li>Audit Log</li>
                <li>Konfigurasi Integrasi Sheet</li>
              </ul>
            </div>
          </div>

          {/* Backup dulu, baru reset — urutannya sengaja begini supaya
              tombol amannya yang lebih dulu terbaca. */}
          <div className="rounded-md border border-[hsl(var(--border))] bg-card p-3">
            <p className="text-sm font-medium">Amankan data dulu</p>
            <p className="mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">
              Unduh seluruh isi database sebagai satu file JSON sebelum menghapus. Reset
              tidak bisa dibatalkan dan aplikasi ini tidak punya backup otomatis.
            </p>
            <a
              href="/api/backup"
              download
              className="mt-2 inline-flex h-8 items-center justify-center rounded-md border border-[hsl(var(--input))] px-3 text-xs font-medium transition-colors hover:bg-[hsl(var(--muted))]"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Unduh Backup (JSON)
            </a>
          </div>

          <FactoryResetForm phrase={FACTORY_RESET_PHRASE} action={factoryReset} />
        </CardContent>
      </Card>
    </div>
  );
}
