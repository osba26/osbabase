# Panduan Setup — OSBABASE

Ikuti langkah ini dari nol sampai aplikasi berjalan.

---

## 1. Prasyarat

Pasang dulu:
- **Node.js** versi LTS (20+) → https://nodejs.org
- **Akun gratis Supabase** → https://supabase.com
- **Akun gratis Vercel** (untuk deploy) → https://vercel.com
- Editor **VS Code**

Cek Node sudah terpasang:
```bash
node -v
npm -v
```

---

## 2. Pasang Dependensi

Dari folder proyek:
```bash
npm install
```

---

## 3. Buat Project Supabase

1. Masuk ke https://supabase.com → **New Project**.
2. Catat **Project URL** dan **anon key** dari menu *Project Settings → API*.
3. Buka *SQL Editor → New query*, tempel seluruh isi
   [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql), lalu **Run**.
   Ini membuat semua tabel, RLS, trigger audit, dan data divisi contoh.

---

## 4. Konfigurasi Environment

Salin contoh lalu isi kredensial:
```bash
cp .env.example .env.local
```
Isi `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
```

---

## 5. Buat Pengguna Pertama (Super Admin)

1. Di dashboard Supabase: *Authentication → Users → Add user* (isi email + password).
   Trigger otomatis membuat baris di tabel `users` dengan role `kesantrian`.
2. Jadikan Super Admin lewat *SQL Editor*:
   ```sql
   update public.users
   set role = 'super_admin', full_name = 'Nama Anda'
   where id = (select id from auth.users where email = 'email-anda@contoh.com');
   ```
3. Role lain diatur dengan cara sama: ganti `'super_admin'` menjadi
   `'admin'` atau `'kesantrian'`.

   | Role | Hak akses |
   |---|---|
   | `super_admin` | Semua, termasuk Health Check & Audit Log |
   | `admin` | Baca + tulis semua data operasional & keuangan |
   | `kesantrian` | Hanya baca |

---

## 6. Jalankan Aplikasi

```bash
npm run dev
```
Buka http://localhost:3000 → akan diarahkan ke halaman login.
Masuk dengan email/password yang dibuat di langkah 5.

---

## 7. Alur Coba Cepat

1. Login sebagai Super Admin.
2. Menu **Anggota** → tambah beberapa santri.
3. Menu **Pelanggaran** → catat pelanggaran (grafik di Dashboard ikut terisi).
4. Menu **Keuangan** → catat pemasukan/pengeluaran (saldo otomatis terhitung).
5. Menu **Audit Log** → lihat semua perubahan tercatat otomatis.

---

## 8. Deploy ke Vercel

1. Push kode ke GitHub.
2. Di Vercel: *New Project* → import repo.
3. Tambahkan environment variable yang sama seperti `.env.local`
   (*Project Settings → Environment Variables*).
4. **Deploy**. Setiap `git push` berikutnya akan auto-deploy.

---

## 9. Hak Akses per Role (ringkas)

| Aksi | Super Admin | Sekretaris | Bendahara | Kesantrian |
|---|:---:|:---:|:---:|:---:|
| Lihat dashboard | ✅ | ✅ | ✅ | ✅ |
| Kelola anggota/pelanggaran/inventaris/proker | ✅ | ✅ | ❌ | ❌ |
| Kelola keuangan | ✅ | ❌ | ✅ | ❌ |
| Lihat audit log | ✅ | ❌ | ❌ | ❌ |

> Hak akses ditegakkan **dua lapis**: di UI (menyembunyikan form) **dan** di database
> melalui Row Level Security — jadi tetap aman walau seseorang memanggil API langsung.

---

## 10. Laporan PDF Otomatis

Menu **Laporan** sudah aktif:
1. Pilih periode (preset "Bulan ini"/"Tahun ini" atau atur tanggal manual).
2. Klik **Generate PDF** → laporan terbuka di tab baru sebagai PDF.
3. Isi: ringkasan organisasi, keuangan (pemasukan/pengeluaran/saldo + per kategori),
   pelanggaran per kategori, peringkat pelanggar, dan status program kerja.

Teknologi: `@react-pdf/renderer` (route `/api/laporan`, runtime Node.js).
Ringan & jalan di Vercel free tier tanpa headless browser.

---

## 11. Langkah Pengembangan Berikutnya

- Sinkronisasi Google Sheets per divisi.
- Upload bukti transaksi ke Supabase Storage.
- Halaman ranking kelas & divisi pada modul Pelanggaran.
- Penilaian kinerja anggota & KPI divisi.

Lihat roadmap lengkap di [`../README.md`](../README.md).
