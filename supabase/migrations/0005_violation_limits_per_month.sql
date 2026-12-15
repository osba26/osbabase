-- =====================================================================
--  OSBABASE — Migration 0005
--
--  Batas pelanggaran jadi PER BULAN (sebelumnya satu nilai berlaku
--  selamanya untuk tiap divisi).
--
--  Baris lama (tanpa month/year) TIDAK dihapus — diperlakukan sebagai
--  "nilai bawaan" yang dipakai kalau bulan yang dibuka belum punya
--  angka sendiri. Urutan pencarian di aplikasi:
--    1) baris persis bulan itu
--    2) baris bulan sebelumnya yang paling dekat  (diwariskan)
--    3) baris bawaan tanpa month/year
--    4) 10
--
--  Jalankan di Supabase SQL Editor > New query > tempel > Run.
-- =====================================================================

alter table public.violation_limits add column if not exists month int;
alter table public.violation_limits add column if not exists year int;

alter table public.violation_limits
  drop constraint if exists violation_limits_month_check;
alter table public.violation_limits
  add constraint violation_limits_month_check
  check (month is null or month between 1 and 12);

-- Batas lama: satu baris per divisi. Sekarang satu baris per divisi per bulan.
alter table public.violation_limits
  drop constraint if exists violation_limits_division_id_key;

drop index if exists public.uq_violation_limits_period;
create unique index uq_violation_limits_period
  on public.violation_limits (division_id, month, year);

create index if not exists idx_vl_period on public.violation_limits (year, month);
