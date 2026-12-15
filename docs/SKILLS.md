# Skill yang Dibutuhkan — OSBABASE

Dokumen ini merinci kompetensi yang diperlukan untuk membangun & memelihara sistem,
beserta sumber belajar gratis. Tujuannya: **pengurus baru bisa belajar bertahap**.

---

## A. Skill Inti (Wajib)

### 1. HTML, CSS, JavaScript dasar
Fondasi semua pengembangan web.
- Sumber: MDN Web Docs, freeCodeCamp.

### 2. TypeScript
Bahasa utama proyek. Menambah keamanan tipe agar bug lebih mudah dicegah.
- Sumber: typescriptlang.org/docs, "Total TypeScript" (gratis dasar).

### 3. React + Next.js (App Router)
Kerangka frontend. Mengatur halaman, komponen, routing, server/client component.
- Sumber: nextjs.org/learn (kursus resmi gratis).

### 4. Tailwind CSS + shadcn/ui
Styling cepat & konsisten. shadcn/ui = kumpulan komponen siap pakai.
- Sumber: tailwindcss.com/docs, ui.shadcn.com.

### 5. SQL & PostgreSQL
Mendesain tabel, relasi, query, dan migrasi.
- Sumber: PostgreSQL Tutorial, SQLBolt (interaktif gratis).

### 6. Supabase
Backend utama: database, autentikasi, storage, RLS.
- Sumber: supabase.com/docs (lengkap + contoh).

### 7. Git & GitHub
Menyimpan riwayat kode, kolaborasi, dan dasar deployment.
- Sumber: GitHub Skills, "Pro Git" (buku gratis).

---

## B. Skill Pendukung

| Skill | Kegunaan di proyek |
|---|---|
| Desain Database & ERD | Merancang skema 14 modul agar rapi & tidak duplikatif |
| Keamanan Aplikasi | RLS, RBAC, validasi input (Zod), session, soft delete |
| Google Sheets/Drive API | Sinkronisasi backup tiap divisi (OAuth / service account) |
| Pembuatan PDF | Laporan otomatis (`@react-pdf/renderer` atau Puppeteer) |
| Charting (Recharts) | Grafik tren pelanggaran, cashflow, KPI |
| Deployment (Vercel) | Publikasi aplikasi + kelola environment variable |
| Penulisan Dokumentasi | Agar regenerasi pengurus lancar |

---

## C. Pemetaan Skill ke Modul

| Modul | Skill utama yang dipakai |
|---|---|
| Dashboard | Next.js, Recharts, query agregasi SQL |
| Pelanggaran | SQL (poin, ranking), Recharts (tren bulanan) |
| Keuangan | SQL (saldo otomatis), PDF (laporan), Storage (bukti) |
| Inventaris | SQL (relasi divisi–barang), riwayat perubahan |
| Program Kerja | SQL (status/progress), Dashboard KPI |
| Penilaian | SQL (skoring), agregasi |
| Laporan Otomatis | PDF generator, query periode |
| Google Sheets sync | Google API, Supabase Edge Functions / cron |
| Audit Log & Keamanan | RLS, trigger PostgreSQL |

---

## D. Urutan Belajar yang Disarankan

1. HTML/CSS/JS dasar → 2. TypeScript → 3. React/Next.js → 4. Tailwind+shadcn
→ 5. SQL/PostgreSQL → 6. Supabase → 7. Git/GitHub → 8. Deployment Vercel.

> **Tips regenerasi:** setiap pengurus cukup kuasai 1–2 area dulu.
> Sekretaris fokus modul data; Bendahara fokus modul keuangan & PDF;
> 1 "maintainer teknis" memahami Supabase + deployment.

---

## E. Tools yang Perlu Dipasang

- Node.js (LTS) + npm
- Editor: VS Code
- Git
- Akun gratis: Supabase, Vercel, Google Cloud (untuk API), GitHub
