-- =====================================================================
--  PUSH INSTAN WEB -> GOOGLE SHEET
--
--  Sebelumnya sinkronisasi hanya satu arah TARIK: Apps Script memanggil
--  /api/sheets/<token> pada trigger waktu. Sekarang aplikasi juga bisa
--  MENDORONG perubahan begitu ada CRUD, dengan memanggil Web App Apps
--  Script milik tiap workbook.
--
--    push_url     URL deployment Web App Apps Script (doPost) workbook ini.
--                 Kosong = workbook itu tetap memakai tarik/manual saja.
--    push_secret  Kata sandi bersama; dikirim di body POST dan dicocokkan
--                 di dalam Apps Script, supaya endpoint "Anyone" tidak bisa
--                 diisi sembarang orang.
--    last_push_*  Jejak percobaan push terakhir untuk ditampilkan di UI.
-- =====================================================================

alter table public.spreadsheet_config
  add column if not exists push_url text,
  add column if not exists push_secret text,
  add column if not exists last_push_at timestamptz,
  add column if not exists last_push_ok boolean,
  add column if not exists last_push_error text;

-- Workbook yang sudah terdaftar sebelum migrasi ini ikut dapat secret,
-- supaya kode Apps Script-nya bisa langsung disalin tanpa langkah tambahan.
update public.spreadsheet_config
   set push_secret = replace(replace(encode(gen_random_bytes(24), 'base64'), '/', '_'), '+', '-')
 where push_secret is null;
