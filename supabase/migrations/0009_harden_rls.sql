-- =====================================================================
-- 0009 — Perketat RLS: hanya akun OSBABASE yang boleh membaca data
-- =====================================================================
-- Masalah: kebijakan baca sebelumnya hanya mensyaratkan
--   auth.role() = 'authenticated'
-- artinya SETIAP akun Supabase Auth yang login. Pendaftaran akun Supabase
-- masih terbuka (Authentication → "Allow new users to sign up"), sehingga
-- orang luar bisa mendaftar dengan emailnya sendiri, lalu membaca data
-- santri, pelanggaran, keuangan, dll. langsung lewat REST API Supabase
-- memakai anon key (yang memang tercantum di kode browser). Halaman web
-- menolak mereka karena tidak punya baris di public.users, tetapi REST API
-- tidak melewati halaman web.
--
-- Perbaikan:
--   1. Baca data hanya untuk akun yang terdaftar di public.users.
--   2. spreadsheet_config (berisi sync_token, push_secret, hash password)
--      hanya untuk super_admin/admin — peran kesantrian tidak perlu.
--
-- Aplikasi tidak terpengaruh: semua akses data aplikasi lewat server dengan
-- service role key, yang tidak dikenai RLS.
--
-- Jalankan sekali di Supabase → SQL Editor. Aman dijalankan ulang.
-- =====================================================================

create or replace function public.is_member()
returns boolean
language sql security definer stable set search_path = public
as $$ select public.current_user_role() is not null; $$;

-- Ganti semua kebijakan SELECT yang hanya mensyaratkan "sudah login".
do $$
declare p record;
begin
  for p in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and cmd = 'SELECT'
      and qual ilike '%auth.role()%authenticated%'
  loop
    execute format('drop policy %I on public.%I;', p.policyname, p.tablename);
    execute format(
      'create policy %I on public.%I for select using (public.is_member());',
      p.policyname, p.tablename
    );
  end loop;
end $$;

-- Token & secret integrasi Sheet: hanya penulis (super_admin/admin).
drop policy if exists spreadsheet_config_read on public.spreadsheet_config;
create policy spreadsheet_config_read on public.spreadsheet_config
  for select using (public.is_writer());

-- Periksa hasilnya: tidak boleh ada baris yang masih memakai auth.role().
-- select tablename, policyname, qual from pg_policies
--   where schemaname = 'public' and cmd = 'SELECT' order by tablename;
