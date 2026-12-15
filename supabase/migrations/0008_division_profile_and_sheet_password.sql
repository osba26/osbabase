-- =====================================================================
--  PROFIL QISM + PASSWORD AKSES SPREADSHEET
--
--  1. PROFIL DIVISI
--     divisions.photo_url  URL foto profil qism di Supabase Storage.
--                          Kosong = pakai inisial nama seperti sebelumnya.
--     Kolom name/slug/color/description/criteria sudah ada sejak migrasi
--     terdahulu; yang baru hanya fotonya.
--
--  2. PASSWORD AKSES SPREADSHEET
--     spreadsheet_config.access_password_hash
--         Hash scrypt password per workbook. NULL = workbook tidak dikunci
--         (perilaku lama, tarik/push langsung jalan).
--
--     CATATAN JUJUR SOAL BATASNYA — password ini menghalangi akses sambil
--     lalu, BUKAN pengamanan sungguhan terhadap orang yang sudah bisa
--     membuka file spreadsheet-nya di Google Drive:
--       - File > Version history tetap memperlihatkan isi sebelum dikunci.
--       - Siapa pun dengan akses edit bisa membaca kode Apps Script.
--     Password-nya sendiri TIDAK disimpan di dalam Apps Script (hanya di
--     sini, dalam bentuk hash) dan diverifikasi di server, jadi membaca
--     kode skrip tidak membocorkan passwordnya. Untuk penguncian yang
--     benar-benar rapat, bagi akses Drive per qism.
-- =====================================================================

alter table public.divisions
  add column if not exists photo_url text;

alter table public.spreadsheet_config
  add column if not exists access_password_hash text;

-- ---------- BUCKET FOTO PROFIL ----------
-- public = true: foto profil memang ditampilkan di halaman divisi, dan URL
-- publik membuat <img> bekerja tanpa perlu signed URL yang kedaluwarsa.
insert into storage.buckets (id, name, public)
values ('division-photos', 'division-photos', true)
on conflict (id) do update set public = true;

-- Unggah/hapus dilakukan server action memakai service role (melewati RLS),
-- jadi yang perlu dibuka di sini hanya BACA untuk publik.
drop policy if exists "Foto divisi bisa dibaca siapa saja" on storage.objects;
create policy "Foto divisi bisa dibaca siapa saja"
  on storage.objects for select
  using (bucket_id = 'division-photos');
