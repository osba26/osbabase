-- =====================================================================
--  OSBABASE — Migration 0002 (Pulihkan RLS dengan aman)
--
--  KONTEKS: RLS sebelumnya dimatikan total di semua tabel, artinya siapa
--  pun yang tahu NEXT_PUBLIC_SUPABASE_ANON_KEY (kunci publik yang memang
--  tertanam di browser) bisa baca DAN TULIS langsung ke database tanpa
--  login. Migrasi ini menyalakan kembali RLS dengan policy yang wajar.
--
--  AMAN dijalankan kapan saja: aplikasi (Next.js) selalu memakai
--  SUPABASE_SERVICE_ROLE_KEY di server (lib/supabase/admin.ts), dan
--  service role SELALU menembus RLS apa pun isi policy-nya. Jadi
--  menyalakan RLS di sini TIDAK mengubah perilaku aplikasi sama sekali —
--  hanya menutup akses langsung dari browser lewat anon key.
--
--  Jalankan di Supabase SQL Editor > New query > tempel > Run.
-- =====================================================================

-- ---------- HELPER: role pengguna saat ini (security definer, hindari rekursi RLS) ----------
-- Drop dulu: versi lama fungsi ini (kalau ada, dari skema sebelumnya) mungkin
-- punya tipe return berbeda (mis. enum user_role), dan Postgres tidak
-- mengizinkan CREATE OR REPLACE mengubah tipe return. CASCADE ikut menghapus
-- is_writer()/is_super_admin() versi lama yang bergantung padanya (aman,
-- akan dibuat ulang di bawah).
drop function if exists public.current_user_role() cascade;
drop function if exists public.is_writer() cascade;
drop function if exists public.is_super_admin() cascade;
drop function if exists public.is_admin() cascade;

create or replace function public.current_user_role()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select role from public.users where id = auth.uid();
$$;

create or replace function public.is_writer()
returns boolean
language sql security definer stable set search_path = public
as $$ select public.current_user_role() in ('super_admin','admin'); $$;

create or replace function public.is_super_admin()
returns boolean
language sql security definer stable set search_path = public
as $$ select public.current_user_role() = 'super_admin'; $$;

-- ---------- NYALAKAN RLS ----------
alter table public.divisions                enable row level security;
alter table public.users                    enable row level security;
alter table public.santri                   enable row level security;
alter table public.division_members         enable row level security;
alter table public.member_performance       enable row level security;
alter table public.member_violations        enable row level security;
alter table public.class_violations         enable row level security;
alter table public.violation_limits         enable row level security;
alter table public.violation_exceed         enable row level security;
alter table public.work_programs            enable row level security;
alter table public.program_notes            enable row level security;
alter table public.program_progress_history enable row level security;
alter table public.inventory_items          enable row level security;
alter table public.finance_transactions     enable row level security;
alter table public.audit_logs               enable row level security;
alter table public.monthly_archives         enable row level security;
alter table public.spreadsheet_config       enable row level security;

-- ---------- USERS: lihat diri sendiri; super_admin lihat & kelola semua ----------
drop policy if exists users_select on public.users;
create policy users_select on public.users for select
  using (id = auth.uid() or public.is_super_admin());

drop policy if exists users_write on public.users;
create policy users_write on public.users for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ---------- DIVISIONS: semua yang login baca; admin/super_admin tulis ----------
drop policy if exists divisions_read on public.divisions;
create policy divisions_read on public.divisions for select
  using (auth.role() = 'authenticated');

drop policy if exists divisions_write on public.divisions;
create policy divisions_write on public.divisions for all
  using (public.is_writer()) with check (public.is_writer());

-- ---------- Tabel operasional umum: baca semua yang login, tulis admin/super_admin ----------
do $$
declare t text;
begin
  foreach t in array array[
    'santri','division_members','member_performance','member_violations',
    'class_violations','violation_limits','violation_exceed','work_programs',
    'program_notes','program_progress_history','inventory_items',
    'finance_transactions','monthly_archives','spreadsheet_config'
  ]
  loop
    execute format('drop policy if exists %1$s_read on public.%1$s;', t);
    execute format(
      'create policy %1$s_read on public.%1$s for select using (auth.role() = ''authenticated'');',
      t
    );
    execute format('drop policy if exists %1$s_write on public.%1$s;', t);
    execute format(
      'create policy %1$s_write on public.%1$s for all using (public.is_writer()) with check (public.is_writer());',
      t
    );
  end loop;
end $$;

-- ---------- AUDIT LOG: hanya super_admin yang boleh baca; tidak ada yang tulis manual ----------
drop policy if exists audit_logs_read on public.audit_logs;
create policy audit_logs_read on public.audit_logs for select
  using (public.is_super_admin());
