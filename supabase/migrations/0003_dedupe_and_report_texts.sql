-- =====================================================================
--  OSBABASE — Migration 0003
--
--  1) Bersihkan duplikat anggota divisi + cegah terulang (UNIQUE index)
--  2) Tabel teks laporan (prakata/penutup) yang bisa diedit dari Pengaturan
--  3) Kolom kriteria penilaian per divisi (untuk PDF, sesuai template docx)
--
--  Jalankan di Supabase SQL Editor > New query > tempel > Run.
-- =====================================================================

-- ---------------------------------------------------------------------
--  1) DEDUPE division_members
--
--  Aturan: untuk tiap (divisi, nama, bulan, tahun) yang sama, PERTAHANKAN
--  baris yang punya paling banyak data kinerja (agar penilaian tidak
--  hilang), lalu yang paling lama dibuat sebagai penentu jika sama.
--  Baris lain dihapus — beserta kinerja/pelanggaran yang menempel padanya
--  (FK on delete cascade).
--
--  Cek dulu apa yang AKAN dihapus (opsional, jalankan terpisah):
--    with ranked as (
--      select dm.id, dm.name, dm.month, dm.year,
--             row_number() over (
--               partition by dm.division_id, lower(dm.name), dm.month, dm.year
--               order by (select count(*) from public.member_performance mp
--                         where mp.member_id = dm.id) desc, dm.created_at asc
--             ) as rn
--      from public.division_members dm
--    )
--    select * from ranked where rn > 1;
-- ---------------------------------------------------------------------
with ranked as (
  select
    dm.id,
    row_number() over (
      partition by dm.division_id, lower(dm.name), dm.month, dm.year
      order by
        (select count(*) from public.member_performance mp where mp.member_id = dm.id) desc,
        dm.created_at asc
    ) as rn
  from public.division_members dm
)
delete from public.division_members
where id in (select id from ranked where rn > 1);

-- Cegah duplikat baru. Pakai lower(name) supaya "Ariq" dan "ariq" dianggap sama.
-- Catatan: baris dengan month/year NULL tetap bisa lebih dari satu (NULL
-- dianggap berbeda oleh Postgres) — itu perilaku yang diterima di sini.
drop index if exists public.uq_division_members_period;
create unique index uq_division_members_period
  on public.division_members (division_id, lower(name), month, year);

-- ---------------------------------------------------------------------
--  2) TEKS LAPORAN (key-value, diedit lewat halaman Pengaturan)
-- ---------------------------------------------------------------------
create table if not exists public.app_texts (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.app_texts (key, value) values
  ('laporan_salam',    'السلام عليكم و رحمة الله و بركاته'),
  ('laporan_prakata',  'Segala puji bagi Allah yang telah membimbing kami hingga bisa menjalankan organisasi ini dengan baik, adil, dan mendidik. Shalawat serta salam selalu kita curahkan kepada baginda Nabi besar Muhammad Shallallahu Alaihi Wa Sallam.

Dalam setiap program butuh adanya perencanaan. Dalam setiap pekerjaan butuh adanya pengorbanan. Dan dalam setiap amanah pasti ada tanggung jawabnya. Tujuannya adalah akurasi, efisiensi, dan transparansi program yang berjalan selama ini.

Oleh karena itu, kami Organisasi Santri Babussalam (OSBA) melaporkan hasil kinerja kami. Semoga Allah mengampuni segala kekurangan dan menerima semua kebaikan kita. Laporan ini kami buat sebagai bahan evaluasi untuk perbaikan ke depannya.'),
  ('laporan_penutup',  'Demikian laporan ini kami susun sebagai bentuk pertanggungjawaban dan bahan evaluasi. Kami memohon maaf atas segala kekurangan, dan berharap laporan ini bermanfaat untuk kemajuan organisasi.'),
  ('laporan_ttd_1',    'Ketua OSBA'),
  ('laporan_ttd_2',    'Sekretaris OSBA')
on conflict (key) do nothing;

alter table public.app_texts enable row level security;

drop policy if exists app_texts_read on public.app_texts;
create policy app_texts_read on public.app_texts for select
  using (auth.role() = 'authenticated');

drop policy if exists app_texts_write on public.app_texts;
create policy app_texts_write on public.app_texts for all
  using (public.is_writer()) with check (public.is_writer());

-- ---------------------------------------------------------------------
--  3) KRITERIA PENILAIAN per divisi (untuk bagian PDF sesuai docx)
-- ---------------------------------------------------------------------
alter table public.divisions add column if not exists criteria text;
