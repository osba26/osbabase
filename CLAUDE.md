# OSBABASE — catatan untuk Claude

Dashboard internal pengurus OSBA (organisasi santri) untuk data santri, pelanggaran, divisi, program kerja, inventaris, keuangan, laporan PDF bulanan, arsip, dan sinkron Google Sheet. Live di https://osbabase.vercel.app (proyek Vercel `osba/osbabase`). Pengguna berbahasa Indonesia; UI juga berbahasa Indonesia.

## Stack
- Next.js 14 App Router dengan folder `src/`, TypeScript, Tailwind. Halaman dashboard di `src/app/(dashboard)/<halaman>/page.tsx` + `actions.ts` (server actions).
- Supabase (Postgres + Auth). Proyek di region Seoul; fungsi Vercel juga di Seoul (`vercel.json` → `regions: ["icn1"]`). Jangan pindahkan region: tiap query lintas benua membuat halaman ~4x lebih lambat.
- Klien: `src/lib/supabase/server.ts` (sesi pengguna), `src/lib/supabase/admin.ts` (service role, `server-only`; hanya boleh dipakai di server setelah `requireRole`/`requireUser` dari `src/lib/auth.ts`).
- Peran: `super_admin`, `admin`, `kesantrian`. Penulisan keuangan dibatasi `canWriteFinance`.
- Middleware ada di `src/middleware.ts` (bukan root — di root tidak pernah dijalankan). Ia memperbarui sesi; `api/sheets` dan `api/cron` dikecualikan.

## Konvensi penting
- Periode bulan: `getPeriod(searchParams)` di `src/lib/period.ts` (URL → cookie `osba_periode` → bulan berjalan). Komponen `month-picker.tsx` menulis cookie itu, jadi pilihan bulan terbawa antar halaman.
- Tombol hapus memakai `SubmitButton` dengan prop `confirm="..."`. Form edit memakai `EditPopover` (modal tengah, satu terbuka sekali).
- Urutan kelas pakai `compareClass` (`src/lib/utils.ts`), bukan urutan teks.
- PDF: `src/lib/pdf/report-document.tsx` (@react-pdf v3) dengan font Noto di `src/lib/pdf/fonts/` (ikut deploy lewat `next.config.mjs`). Salam Arab digambar sebagai vektor via fontkit karena react-pdf memotong teks Arab. Route `api/laporan` dan `api/arsip/[id]` memakai `maxDuration = 60`.
- Google Sheet: kode Apps Script dibuat di `src/lib/sheets/`, endpoint tarik `api/sheets/[token]`, push via `push.ts` (timeout 9 dtk; balasan "busy" = gagal). Workbook bisa dikunci password (scrypt). Tanpa periode, endpoint mengirim bulan terakhir yang berisi data. Setelah kode Apps Script diubah, pengguna harus menyalin ulang dan deploy "New version" di tiap spreadsheet.
- Migrasi SQL di `supabase/migrations/` dijalankan manual oleh pengguna di SQL Editor Supabase (terakhir: `0009_harden_rls.sql`, fungsi `is_member()`).

## Cek & deploy
- `npx tsc --noEmit` lalu `npm run build`. Dev: `npm run dev` (port 3000); halaman butuh login — pengguna login sendiri di panel browser.
- Deploy: `vercel --prod --yes` dari folder ini, hanya setelah pengguna setuju. `.vercelignore` mencegah `.env*`, PDF, SQL, docs, dan `.claude` ikut terunggah — jaga file itu bila menambah file sensitif.
- Git: repo privat https://github.com/osba26/osbabase (branch `main`). `.gitignore` sengaja ketat (env, PDF/ekspor data, .vercel, .claude); pindai rahasia sebelum commit. Push hanya bila pengguna minta.

## Keamanan (sudah diverifikasi Des 2026)
- Service role key, `CRON_SECRET`, dan token OIDC tidak ada di bundle klien. Kunci publik ber-role `anon` dan membaca 0 baris di semua tabel.
- Pendaftaran akun Supabase dimatikan; akun baru dibuat super admin dari halaman Pengaturan.
- Semua API mengembalikan 401 tanpa login; cron fail-closed bila `CRON_SECRET` kosong. Header keamanan + `noindex` diatur di `next.config.mjs`.
- Bucket `division-photos` sengaja publik (foto divisi).
