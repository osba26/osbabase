# OSBABASE

Sistem informasi manajemen berbasis web untuk **Organisasi Santri Babussalam (OSBA)**.
Menjadi **Single Source of Truth**: data diinput sekali, dipakai ulang untuk dashboard,
monitoring, statistik, spreadsheet, dan laporan otomatis.

> Dokumen ini adalah **buku panduan utama**. Semua keputusan teknis mengikuti prinsip:
> Cloud First · Open Source Friendly · Long Term Maintainability · Clean Architecture ·
> Secure by Default · Mobile Friendly · Low Maintenance · Cost Efficient · Documentation First.

---

## 1. Ringkasan Teknologi (Tech Stack)

| Lapisan | Teknologi | Alasan dipilih |
|---|---|---|
| Frontend | Next.js 14 (App Router) + TypeScript | Stabil, komunitas besar, gratis di Vercel |
| Styling | Tailwind CSS + shadcn/ui | Cepat, konsisten, mudah diregenerasi |
| Backend & DB | Supabase (PostgreSQL) | Auth + DB + Storage dalam satu layanan gratis |
| Auth | Supabase Auth | RBAC + RLS terintegrasi |
| Storage | Supabase Storage | Bukti transaksi, dokumen, lampiran |
| Hosting | Vercel | Gratis, auto-deploy dari Git |
| Integrasi | Google Sheets API, Google Drive API | Backup & regenerasi |
| Laporan | PDF generator (`@react-pdf/renderer` / Puppeteer) | Laporan otomatis |
| Visualisasi | Recharts | Ringan, cocok dengan React |

---

## 2. Skill / Kompetensi yang Dibutuhkan

Lihat detail di [`docs/SKILLS.md`](docs/SKILLS.md). Ringkasnya:

**Wajib (inti):**
- Next.js + React + TypeScript (frontend & routing)
- Tailwind CSS + shadcn/ui (UI)
- SQL & PostgreSQL (skema, query, migrasi)
- Supabase (Auth, RLS/RBAC, Storage, Edge Functions)
- Git & GitHub (versioning, kolaborasi)

**Pendukung:**
- Desain database & ERD
- Keamanan aplikasi (RLS, validasi input, session)
- Google Sheets/Drive API (OAuth, service account)
- Pembuatan PDF & charting
- Deployment Vercel + manajemen environment variable
- Penulisan dokumentasi (untuk regenerasi pengurus)

> Tidak harus satu orang menguasai semua. Panduan ini dibuat agar pengurus baru
> bisa belajar bertahap tanpa bergantung pada satu orang.

---

## 3. Modul Sistem

Dashboard · Pelanggaran · Inventaris · Program Kerja · Penilaian Divisi ·
Penilaian Anggota · Keuangan · Agenda · Arsip Dokumen · Audit Log ·
Notifikasi · Health Check · Pengaturan · Laporan Otomatis.

---

## 4. Role Pengguna (RBAC)

| Role | Hak akses |
|---|---|
| **Super Admin** | Akses penuh seluruh sistem |
| **Sekretaris** | Anggota, divisi, proker, pelanggaran, inventaris, penilaian, dokumen, laporan |
| **Bendahara** | Kas masuk/keluar, saldo, bukti transaksi, laporan keuangan |
| **Kesantrian** | Hanya monitoring (lihat dashboard/statistik/grafik, unduh laporan) — read-only |

Penegakan akses dilakukan **berlapis**: cek role di UI **dan** Row Level Security di database.

---

## 5. Struktur Folder (Rencana)

```
megadatabaseosba/
├── README.md                  # buku panduan (file ini)
├── docs/                      # dokumentasi teknis
│   ├── SKILLS.md              # daftar skill & cara belajar
│   ├── ARCHITECTURE.md        # arsitektur sistem
│   ├── DATABASE.md            # skema & ERD
│   ├── SETUP.md               # cara setup dari nol
│   ├── DEPLOYMENT.md          # cara deploy ke Vercel
│   └── SOP-REGENERASI.md      # serah terima ke pengurus baru
├── supabase/
│   └── migrations/            # SQL migration
├── src/
│   ├── app/                   # halaman Next.js (App Router)
│   ├── components/            # komponen UI (shadcn)
│   ├── lib/                   # helper, supabase client
│   ├── modules/               # logika per modul
│   └── types/                 # tipe TypeScript
├── public/
└── .env.example               # contoh environment variable
```

---

## 6. Roadmap Pengembangan (Bertahap)

1. **Fase 0 — Fondasi:** setup repo, Next.js, Supabase, auth, RBAC dasar.
2. **Fase 1 — Master Data:** anggota, divisi, role.
3. **Fase 2 — Modul Inti:** Pelanggaran, Keuangan, Inventaris.
4. **Fase 3 — Kinerja:** Program Kerja, Penilaian Divisi & Anggota.
5. **Fase 4 — Output:** Dashboard, grafik, Laporan PDF otomatis.
6. **Fase 5 — Integrasi & Hardening:** Google Sheets sync, Audit Log, Health Check, notifikasi.

> Pendekatan **MVP dulu**: bangun yang dipakai harian (Pelanggaran & Keuangan) lebih awal,
> baru fitur lanjutan. Ini mengurangi technical debt dan mempercepat manfaat nyata.

---

## 7. Cara Memulai (Quick Start)

Belum ada kode — ini langkah awal saat mulai membangun:

```bash
# 1. Buat project Next.js + TypeScript + Tailwind
npx create-next-app@latest . --typescript --tailwind --app --eslint

# 2. Pasang shadcn/ui
npx shadcn@latest init

# 3. Pasang Supabase client
npm install @supabase/supabase-js @supabase/ssr

# 4. Salin environment variable
cp .env.example .env.local   # lalu isi kredensial Supabase

# 5. Jalankan
npm run dev
```

Detail lengkap ada di [`docs/SETUP.md`](docs/SETUP.md).

---

## 8. Prinsip Keamanan

- **Row Level Security (RLS)** aktif di semua tabel sensitif.
- **RBAC** berbasis kolom `role` + kebijakan RLS.
- **Audit Log** untuk setiap perubahan data penting.
- **Soft Delete** (kolom `deleted_at`) agar data tidak hilang permanen.
- **Validasi input** di frontend (Zod) **dan** constraint database.
- **Session Management** lewat Supabase Auth.

---

## 9. Catatan Regenerasi

Sistem ini dirancang agar **tidak bergantung pada satu orang/komputer**:
- Semua di cloud (Supabase + Vercel), bisa diakses dari mana saja.
- Dokumentasi lengkap di folder `docs/`.
- SOP serah terima ada di [`docs/SOP-REGENERASI.md`](docs/SOP-REGENERASI.md).

---

*Dikelola oleh pengurus OSBA. Dibangun dengan layanan gratis selama memenuhi kebutuhan organisasi.*
