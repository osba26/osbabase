-- =====================================================================
--  OSBABASE — Migration 0004
--
--  Jumlah minggu aturan berjalan, per divisi per bulan.
--
--  Konteks: aturan sebuah divisi kadang baru mulai di tengah bulan
--  (mis. minggu ke-3), jadi angka pelanggaran bulan itu tidak mencerminkan
--  satu bulan penuh. Nilai ini MURNI KETERANGAN — tidak dipakai untuk
--  menghitung ulang total pelanggaran mana pun.
--
--  Jalankan di Supabase SQL Editor > New query > tempel > Run.
-- =====================================================================

create table if not exists public.division_rule_weeks (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions (id) on delete cascade,
  weeks int not null default 4 check (weeks between 1 and 5),
  month int not null check (month between 1 and 12),
  year int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (division_id, month, year)
);

create index if not exists idx_drw_period on public.division_rule_weeks (month, year);

alter table public.division_rule_weeks enable row level security;

drop policy if exists division_rule_weeks_read on public.division_rule_weeks;
create policy division_rule_weeks_read on public.division_rule_weeks for select
  using (auth.role() = 'authenticated');

drop policy if exists division_rule_weeks_write on public.division_rule_weeks;
create policy division_rule_weeks_write on public.division_rule_weeks for all
  using (public.is_writer()) with check (public.is_writer());
