-- =====================================================================
--  OSBABASE — Skema Lengkap (Supabase Auth)
--
--  CATATAN: File ini adalah CERMINAN dari skema yang sudah LIVE di
--  database production (Vercel). Database sudah berisi data.
--  JANGAN jalankan ulang di database yang sudah berisi data kecuali
--  Anda memang ingin membuat ulang dari nol.
--
--  Auth memakai Supabase Auth (email + password). Tabel public.users
--  hanya menyimpan profil & role, ter-link ke auth.users.
--  RLS dimatikan — kontrol akses dilakukan di server (middleware + role).
-- =====================================================================

-- ---------- DIVISI ----------
create table if not exists public.divisions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  color text not null default '#6b7280',
  description text,
  created_at timestamptz not null default now()
);

-- ---------- USERS (profil + role, link ke auth.users) ----------
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'kesantrian'
    check (role in ('super_admin','admin','kesantrian')),
  division_id uuid references public.divisions (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Trigger: otomatis buat baris public.users saat user auth dibuat
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'role', 'kesantrian')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- SANTRI ----------
create table if not exists public.santri (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  class text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists idx_santri_class on public.santri (class);

alter table public.santri drop constraint if exists santri_class_check;
alter table public.santri add constraint santri_class_check
  check (class in ('7A','7B','8A','8B','9A','9B','10A','10B','11A','11B','12A','12B'));

-- ---------- ANGGOTA DIVISI ----------
create table if not exists public.division_members (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions (id) on delete cascade,
  name text not null,
  role_in_division text not null default 'anggota'
    check (role_in_division in ('ketua','wakil','sekretaris','bendahara','anggota')),
  joined_month int not null,
  joined_year int not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_div_members_div on public.division_members (division_id);
alter table public.division_members add column if not exists month int;
alter table public.division_members add column if not exists year int;

-- ---------- KINERJA ANGGOTA (versioned per bulan) ----------
create table if not exists public.member_performance (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions (id) on delete cascade,
  member_id uuid not null references public.division_members (id) on delete cascade,
  month int not null check (month between 1 and 12),
  year int not null,
  performance_pct int not null default 0 check (performance_pct between 0 and 100),
  notes text,
  created_at timestamptz not null default now(),
  unique (member_id, month, year)
);

-- ---------- PELANGGARAN ANGGOTA OSBA (kumulatif per kategori divisi) ----------
create table if not exists public.member_violations (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions (id) on delete cascade,
  member_id uuid not null references public.division_members (id) on delete cascade,
  category_division_id uuid not null references public.divisions (id) on delete cascade,
  count int not null default 0 check (count >= 0),
  month int not null check (month between 1 and 12),
  year int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (member_id, category_division_id, month, year)
);
create index if not exists idx_mv_division on public.member_violations (division_id);
create index if not exists idx_mv_member on public.member_violations (member_id);

-- ---------- PELANGGARAN (kelas-based, kumulatif per bulan) ----------
create table if not exists public.class_violations (
  id uuid primary key default gen_random_uuid(),
  class text not null,
  division_id uuid not null references public.divisions (id) on delete cascade,
  count int not null default 0 check (count >= 0),
  month int not null check (month between 1 and 12),
  year int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class, division_id, month, year)
);
create index if not exists idx_cv_class on public.class_violations (class);
create index if not exists idx_cv_month on public.class_violations (month, year);

alter table public.class_violations drop constraint if exists class_violations_class_check;
alter table public.class_violations add constraint class_violations_class_check
  check (class in ('7A','7B','8A','8B','9A','9B','10A','10B','11A','11B','12A','12B'));

-- ---------- BATAS PELANGGARAN per divisi ----------
create table if not exists public.violation_limits (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions (id) on delete cascade unique,
  monthly_limit int not null default 10,
  updated_at timestamptz not null default now()
);

-- ---------- SANTRI MELEBIHI BATAS ----------
create table if not exists public.violation_exceed (
  id uuid primary key default gen_random_uuid(),
  santri_id uuid not null references public.santri (id) on delete cascade,
  division_id uuid not null references public.divisions (id) on delete cascade,
  count int not null default 0,
  month int not null check (month between 1 and 12),
  year int not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (santri_id, division_id, month, year)
);

-- ---------- PROGRAM KERJA ----------
create table if not exists public.work_programs (
  id uuid primary key default gen_random_uuid(),
  division_id uuid references public.divisions (id) on delete set null,
  title text not null,
  target text,
  pic text,
  status text not null default 'planned'
    check (status in ('planned','in_progress','done','cancelled')),
  progress int not null default 0 check (progress between 0 and 100),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.work_programs add column if not exists month int;
alter table public.work_programs add column if not exists year int;

-- ---------- CATATAN PROGRAM ----------
create table if not exists public.program_notes (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.work_programs (id) on delete cascade,
  note text not null,
  month int not null,
  year int not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- HISTORY PROGRESS PROGRAM (versioned) ----------
create table if not exists public.program_progress_history (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.work_programs (id) on delete cascade,
  progress int not null check (progress between 0 and 100),
  status text not null,
  month int not null,
  year int not null,
  created_at timestamptz not null default now()
);

-- ---------- INVENTARIS ----------
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  division_id uuid references public.divisions (id) on delete set null,
  name text not null,
  condition text not null default 'baik',
  quantity int not null default 1 check (quantity >= 0),
  location text,
  pic text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.inventory_items add column if not exists month int;
alter table public.inventory_items add column if not exists year int;

-- ---------- KEUANGAN ----------
create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('income','expense')),
  amount numeric(14, 2) not null check (amount > 0),
  category text not null,
  description text,
  occurred_on date not null default current_date,
  month int check (month between 1 and 12),
  year int,
  proof_url text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists idx_finance_date on public.finance_transactions (occurred_on);

-- ---------- AUDIT LOG ----------
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid references auth.users (id) on delete set null,
  table_name text not null,
  action text not null,
  row_id text,
  changes jsonb,
  created_at timestamptz not null default now()
);

-- ---------- ARSIP BULANAN ----------
create table if not exists public.monthly_archives (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  month int not null,
  year int not null,
  data jsonb,
  generated_at timestamptz not null default now(),
  unique (type, month, year)
);

-- ---------- REGISTRY WORKBOOK / GOOGLE SHEETS ----------
create table if not exists public.spreadsheet_config (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  division_id uuid references public.divisions (id) on delete cascade,
  sync_token text not null unique,
  spreadsheet_url text,
  last_sync_at timestamptz,
  last_sync_rows int,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- =====================================================================
--  AUDIT TRIGGER
-- =====================================================================
create or replace function public.log_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row_id text;
begin
  v_row_id := coalesce((case when tg_op = 'DELETE' then old.id else new.id end)::text, '');
  insert into public.audit_logs (actor, table_name, action, row_id, changes)
  values (
    auth.uid(),
    tg_table_name,
    tg_op,
    v_row_id,
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end
  );
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'finance_transactions','inventory_items','work_programs',
    'class_violations','division_members','member_performance','santri'
  ]
  loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s;', t);
    execute format(
      'create trigger audit_%1$s after insert or update or delete on public.%1$s
       for each row execute function public.log_audit();', t);
  end loop;
end $$;

-- =====================================================================
--  VIEW: saldo keuangan berjalan
-- =====================================================================
create or replace view public.finance_balance as
select
  coalesce(sum(amount) filter (where type = 'income'), 0)  as total_income,
  coalesce(sum(amount) filter (where type = 'expense'), 0) as total_expense,
  coalesce(sum(amount) filter (where type = 'income'), 0)
    - coalesce(sum(amount) filter (where type = 'expense'), 0) as balance
from public.finance_transactions
where deleted_at is null;

-- =====================================================================
--  RLS DISABLED (akses dikontrol di server lewat middleware + role)
-- =====================================================================
alter table public.divisions                disable row level security;
alter table public.users                    disable row level security;
alter table public.santri                   disable row level security;
alter table public.division_members         disable row level security;
alter table public.member_performance       disable row level security;
alter table public.member_violations        disable row level security;
alter table public.class_violations         disable row level security;
alter table public.violation_limits         disable row level security;
alter table public.violation_exceed         disable row level security;
alter table public.work_programs            disable row level security;
alter table public.program_notes            disable row level security;
alter table public.program_progress_history disable row level security;
alter table public.inventory_items          disable row level security;
alter table public.finance_transactions     disable row level security;
alter table public.audit_logs               disable row level security;
alter table public.monthly_archives         disable row level security;
alter table public.spreadsheet_config       disable row level security;

-- =====================================================================
--  SEED: 10 divisi (sesuai brand guideline OSBA)
-- =====================================================================
insert into public.divisions (name, slug, color, description) values
  ('BPH',                 'bph',          '#1e3a6e', 'Badan Pengurus Harian'),
  ('Divisi Ibadah',       'ibadah',       '#00897b', 'Divisi keagamaan dan ibadah'),
  ('Divisi Keamanan',     'keamanan',     '#00bcd4', 'Ketertiban dan keamanan'),
  ('Divisi Bahasa',       'bahasa',       '#8d6e63', 'Bahasa dan literasi'),
  ('Divisi Kebersihan',   'kebersihan',   '#4caf50', 'Kebersihan lingkungan'),
  ('Divisi Olahraga',     'olahraga',     '#ff6d00', 'Olahraga dan prestasi'),
  ('Divisi Kesehatan',    'kesehatan',    '#e53935', 'Kesehatan santri'),
  ('Divisi Publikasi',    'publikasi',    '#7b1fa2', 'Dokumentasi dan media'),
  ('Divisi Perpustakaan', 'perpustakaan', '#6d4c41', 'Perpustakaan dan literasi'),
  ('Divisi Sosial',       'sosial',       '#00796b', 'Sosial dan kemasyarakatan')
on conflict (name) do nothing;

-- Seed batas default untuk semua divisi
insert into public.violation_limits (division_id, monthly_limit)
select id, 10 from public.divisions
on conflict (division_id) do nothing;
